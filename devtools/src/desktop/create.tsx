// Create: clone a voice from uploaded samples (with a consent checkbox), or design one from a description.
import { Button, Checkbox, Codicon, host, Input, Textarea, useQueryClient, usePluginI18n, useValue } from '@hermes/plugin-sdk'
import { type ChangeEvent, useEffect, useRef, useState } from 'react'

import { $available, type AgentPin, agentKey, ambiguousRoute, ApiError, type Candidate, currentAgentEpoch, currentPin, errorText, pluginCtx, post, refreshAvailability, samePin } from './api'
import { $playing, play, stop } from './audio'
import { LIMITS, clamp } from './limits'
import { keepCreated } from './favourites'
import { PLUGIN_ID, useAccountText } from './strings'
import { BilledNote, card, muted } from './ui'
import { AgentChanged, cloneVoice, type CreatedVoice, MAX_FILE_BYTES, MAX_FILES } from './upload'

const label = { display: 'grid', fontSize: 12, gap: 6, minWidth: 0 } as const
const panel = { ...card, minWidth: 0, overflowWrap: 'anywhere' } as const
const DESIGN_TTL_MS = 60 * 60_000  // fish_audio.voices._prune
type CreateProps = { active: boolean; pin: AgentPin }

// Keep drafts and pending requests in this page's React state. Inactive cards render no controls.
export function CreateTab(props: CreateProps) {
  return (
    <div style={{ display: props.active ? 'grid' : 'none', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', padding: '0 var(--fish-gutter, 24px)' }}>
      <DesignCard {...props} />
      <CloneCard {...props} />
    </div>
  )
}

function CloneCard({ active, pin }: CreateProps) {
  const t = usePluginI18n(PLUGIN_ID)
  const billedNote = useAccountText('cloneBilled', 'operatorCloneBilled')
  const client = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [consent, setConsent] = useState(false)
  // Retain message identity so an existing inline notice follows a locale switch.
  const [status, setStatus] = useState<null | string | { key: string; args: unknown[] }>(null)
  const [busy, setBusy] = useState(false)

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files ?? [])
    event.target.value = ''
    const tooBig = chosen.find(file => file.size > MAX_FILE_BYTES)
    if (chosen.length > MAX_FILES) return setStatus({ key: 'tooMany', args: [] })
    const empty = chosen.find(file => file.size === 0)
    if (empty) return setStatus({ key: 'emptyFile', args: [empty.name] })
    if (tooBig) return setStatus({ key: 'tooLarge', args: [tooBig.name] })
    setStatus(null)
    setFiles(chosen)
  }

  const inFlight = useRef(false)
  const owner = currentAgentEpoch()
  const current = () => currentAgentEpoch() === owner && !ambiguousRoute() && samePin(currentPin(), pin)
  const submit = async () => {
    if (inFlight.current) return  // a second click in the same tick, before `busy` re-renders
    if (!current()) return setStatus({ key: 'agentChangedNothingSent', args: [] })
    inFlight.current = true
    setBusy(true)
    try {
      const voice = await cloneVoice(
        files,
        { consent, description: description.trim(), title: title.trim() },
        pin,
        { current: currentPin, epoch: currentAgentEpoch, rest: (path, opts) => pluginCtx().rest(path, opts) },
        (n, sent, total) => setStatus({ key: 'uploading', args: [n, files.length, Math.round((sent / Math.max(1, total)) * 100)] })
      )
      if (!current()) return
      setStatus({ key: keepCreated(pin, voice) ? 'operatorCloned' : 'cloned', args: [voice.title] })
      notifySavedName(voice)
      setFiles([])
      setTitle('')
      setDescription('')
      setConsent(false)
      void client.invalidateQueries({ queryKey: ['fish-audio', agentKey(pin), 'mine'] })
      void refreshAvailability()
    } catch (error) {
      if (!current()) return
      setStatus(error instanceof AgentChanged ? { key: 'agentChanged', args: [] } : errorText(error))
    } finally {
      inFlight.current = false
      if (current()) setBusy(false)
    }
  }

  if (!active) return null
  const ready = files.length > 0 && title.trim().length > 0 && consent && !busy
  return (
    <section style={panel}>
      <h2 style={{ fontSize: 15, fontWeight: 600, margin: '0 0 4px' }}>{t('cloneTitle')}</h2>
      <p style={{ ...muted, fontSize: 12, lineHeight: 1.5, margin: '0 0 12px' }}>{t('cloneBody')}</p>
      <div style={{ display: 'grid', gap: 10 }}>
        <input accept="audio/*,.mp3,.wav,.ogg,.webm,.flac,.m4a,.mp4" hidden multiple onChange={pick} ref={input} type="file" />
        <div style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button disabled={busy} onClick={() => input.current?.click()} size="xs" variant="secondary">
            <Codicon name="cloud-upload" />
            {t('chooseFiles')}
          </Button>
          <span style={{ ...muted, fontSize: 12 }}>{files.map(file => file.name).join(', ')}</span>
        </div>
        <label style={label}>
          {t('voiceTitle')}
          <Input disabled={busy} onChange={(e: ChangeEvent<HTMLInputElement>) => setTitle(clamp(e.target.value, LIMITS.title))} value={title} />
        </label>
        <label style={label}>
          {t('descriptionOptional')}
          <Input disabled={busy} onChange={(e: ChangeEvent<HTMLInputElement>) => setDescription(clamp(e.target.value, LIMITS.description))} value={description} />
        </label>
        <label style={{ alignItems: 'flex-start', display: 'flex', fontSize: 12, gap: 8, lineHeight: 1.4 }}>
          <Checkbox
            aria-label={t('consent')}
            checked={consent}
            disabled={busy}
            onCheckedChange={(value: boolean) => setConsent(value === true)}
            // The kit's unchecked border is near-white in the light theme; give it the muted text colour.
            style={consent ? undefined : { borderColor: 'var(--ui-text-tertiary)' }}
          />
          <span>{t('consent')}</span>
        </label>
        <BilledNote text={billedNote} />
        <div style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Button disabled={!ready} loading={busy} onClick={() => void submit()}>
            {t('clone')}
          </Button>
          {status && (
            <span role="status" style={{ ...muted, fontSize: 12 }}>
              {typeof status === 'string' ? status : t(status.key, ...status.args)}
            </span>
          )}
        </div>
      </div>
    </section>
  )
}

function DesignCard({ active, pin }: CreateProps) {
  const t = usePluginI18n(PLUGIN_ID)
  const billedNote = useAccountText('designBilled', 'operatorDesignBilled')
  const available = useValue($available)
  const savedKey = available && available.account === false ? 'operatorSaved' : 'saved'
  const client = useQueryClient()
  const playing = useValue($playing)
  const [instruction, setInstruction] = useState('')
  const [candidates, setCandidates] = useState<(Candidate | null)[]>([])
  const [names, setNames] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState<Record<string, string>>({})
  const [expiresAt, setExpiresAt] = useState(0)
  const [expired, setExpired] = useState(false)
  const [busy, setBusy] = useState<null | string>(null)
  const inFlight = useRef(false)
  const owner = currentAgentEpoch()
  const current = () => currentAgentEpoch() === owner && !ambiguousRoute() && samePin(currentPin(), pin)

  const expire = () => {
    for (const candidate of candidates) if (candidate) stop(`design:${candidate.design_token}`)
    if (candidates.some(c => c && !saved[c.design_token])) setExpired(true)
    setExpiresAt(0)
    setCandidates([])
    setNames({})
    setSaved({})
  }
  useEffect(() => {
    // An in-flight save may already have succeeded on the gateway. Let it finish.
    if (!expiresAt || busy) return
    const timer = setTimeout(expire, Math.max(0, expiresAt - Date.now()))
    return () => clearTimeout(timer)
  }, [expiresAt, busy, candidates, saved])

  const design = async () => {
    if (inFlight.current) return
    if (!current()) return host.notify({ kind: 'error', message: pluginCtx().i18n.t('agentChangedNothingSent') })
    inFlight.current = true
    setBusy('design')
    stop()
    try {
      const res = await post<{ candidates: Candidate[] }>('/design', { instruction: instruction.trim(), n: 2 }, 180_000)
      if (!current()) return
      setCandidates(res.candidates)
      setExpiresAt(Date.now() + DESIGN_TTL_MS)
      setExpired(false)
      setNames({})
      setSaved({})
      void refreshAvailability()
    } catch (error) {
      if (current()) host.notify({ kind: 'error', message: errorText(error) })
    } finally {
      inFlight.current = false
      if (current()) setBusy(null)
    }
  }

  const save = async (candidate: Candidate) => {
    if (inFlight.current) return
    if (!current()) return host.notify({ kind: 'error', message: pluginCtx().i18n.t('agentChangedNothingSent') })
    if (Date.now() >= expiresAt) return expire()
    const title = (names[candidate.design_token] ?? '').trim()
    inFlight.current = true
    setBusy(candidate.design_token)
    try {
      const res = await post<{ voice: { id: string; title: string }; saved_name?: string; saved_name_note?: string }>('/design/save', { design_token: candidate.design_token, title }, 120_000)
      if (!current()) return
      setSaved({ ...saved, [candidate.design_token]: res.voice.title })
      host.notify({ kind: 'success', message: keepCreated(pin, res.voice) ? pluginCtx().i18n.t('operatorSaved', res.voice.title) : pluginCtx().i18n.t('saved', res.voice.title) })
      notifySavedName({ ...res.voice, saved_name: res.saved_name, saved_name_note: res.saved_name_note })
      void client.invalidateQueries({ queryKey: ['fish-audio', agentKey(pin), 'mine'] })
    } catch (error) {
      if (!current()) return
      // A restart or receipt eviction can invalidate just one token before the one-hour limit.
      if (error instanceof ApiError && error.kind === 'invalid' && error.message.startsWith('Unknown or expired design')) {
        stop(`design:${candidate.design_token}`)
        setExpired(true)
        setCandidates(candidates.map(c => c === candidate ? null : c))  // keep other candidate numbers stable
        setNames(currentNames => {
          const { [candidate.design_token]: removed, ...rest } = currentNames
          return rest
        })
      } else host.notify({ kind: 'error', message: errorText(error) })
    } finally {
      inFlight.current = false
      if (current()) setBusy(null)
    }
  }

  if (!active) return null
  return (
    <section style={panel}>
      <h2 style={{ fontSize: 15, fontWeight: 600, margin: '0 0 4px' }}>{t('designTitle')}</h2>
      <p style={{ ...muted, fontSize: 12, lineHeight: 1.5, margin: '0 0 12px' }}>{t('designBody')}</p>
      <div style={{ display: 'grid', gap: 10 }}>
        <Textarea
          aria-label={t('designTitle')}
          disabled={busy !== null}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setInstruction(clamp(e.target.value, LIMITS.instruction))}
          placeholder={t('designPlaceholder')}
          rows={3}
          value={instruction}
        />
        <BilledNote text={billedNote} />
        <div>
          <Button disabled={!instruction.trim() || busy !== null} loading={busy === 'design'} onClick={() => void design()}>
            {busy === 'design' ? t('designing') : t('design')}
          </Button>
        </div>
        {expired && <span role="status" style={{ ...muted, fontSize: 12 }}>{t('designExpired')}</span>}
        {candidates.map((candidate, i) => {
          if (!candidate) return null
          const key = `design:${candidate.design_token}`
          return (
            <div
              key={candidate.design_token}
              style={{ alignItems: 'center', borderTop: '1px solid var(--ui-stroke-tertiary)', display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 10 }}
            >
              <Button
                disabled={!candidate.audio}
                onClick={() => current() && (playing === key ? stop() : candidate.audio && play(key, candidate.audio, candidate.mime))}
                size="xs"
                variant="secondary"
              >
                <Codicon name={playing === key ? 'debug-stop' : 'play'} />
                {t('candidate', i + 1)}
              </Button>
              {saved[candidate.design_token] ? (
                <span style={{ ...muted, fontSize: 12 }}>{t(savedKey, saved[candidate.design_token])}</span>
              ) : (
                <>
                  <div style={{ flex: 1, minWidth: 140 }}>
                    <Input
                      aria-label={t('saveAsN', i + 1)}
                      disabled={busy === candidate.design_token}
                      onChange={(e: ChangeEvent<HTMLInputElement>) => setNames({ ...names, [candidate.design_token]: clamp(e.target.value, LIMITS.title) })}
                      placeholder={t('saveAs')}
                      value={names[candidate.design_token] ?? ''}
                    />
                  </div>
                  <Button
                    disabled={!(names[candidate.design_token] ?? '').trim() || busy !== null}
                    loading={busy === candidate.design_token}
                    onClick={() => void save(candidate)}
                    size="xs"
                  >
                    {t('save')}
                  </Button>
                </>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** Operator mode gives a new voice a saved name; say which one, or why there is none (the gateway's own words). */
function notifySavedName(voice: CreatedVoice) {
  if (voice.saved_name) host.notify({ kind: 'info', message: pluginCtx().i18n.t('savedNameAdded', voice.saved_name, voice.title) })
  else if (voice.saved_name_note) host.notify({ kind: 'warning', message: voice.saved_name_note })
}
