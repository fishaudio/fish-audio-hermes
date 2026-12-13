import { LIMITS, clamp } from './limits'
// The Voices page: header, tabs (Library, My voices, Create, Account) and the no-key onboarding card.
import {
  atom,
  Badge,
  Button,
  Codicon,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  ErrorState,
  host,
  Input,
  SearchField,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
  SegmentedControl,
  useQuery,
  useQueryClient,
  usePluginI18n,
  useValue
} from '@hermes/plugin-sdk'
import { type ReactNode, useEffect, useState } from 'react'

import {
  $account,
  $available,
  $availableError,
  $tab,
  type Account,
  type AgentPin,
  agentKey,
  ambiguousRoute,
  ApiError,
  call,
  currentAgentEpoch,
  currentPin,
  errorText,
  patchVoice,
  pluginCtx,
  post,
  query,
  refreshAvailability,
  samePin,
  useAgentPin,
  type Voice,
  type VoiceSetup,
  type VoicesResponse
} from './api'
import { $playing, $previewRevision, cachedPreview, play, playbackEpoch, releasePlayback, rememberPreview, stop } from './audio'
import { CreateTab } from './create'
import { $favouritesRevision, forgetFavourite, readFavourites, writeFavourites } from './favourites'
import { hasAgentSettings, openSettings, LANGUAGES, LINKS, PLUGIN_ID, useAccountText } from './strings'
import { SettingsPage } from './settings-page'
import { providerName, ProviderSummary } from './providers'
import { ActivationOptions } from './activation'
import { BilledNote, card, LoadError, muted, Rows } from './ui'

const pad = '0 var(--fish-gutter, 24px)'

/** A read for the captured agent: refused when another agent is selected now, dropped when it changed meanwhile,
 *  so one agent's results never land in another agent's query cache. */
export function readFor<T>(pin: AgentPin, path: string): Promise<T> {
  const changed = () => new ApiError('agent_changed', pluginCtx().i18n.t('agentChangedNothingSent'))
  const epoch = currentAgentEpoch()
  if (ambiguousRoute() || !samePin(currentPin(), pin)) return Promise.reject(changed())
  return call<T>(path).then(res => {
    if (epoch !== currentAgentEpoch() || !samePin(currentPin(), pin)) throw changed()
    return res
  })
}

/** A plan renews only when Fish reports an active (or trial) subscription that is not set to cancel. */
const renews = (plan: NonNullable<Account['package']>) =>
  plan.cancel_at_period_end === false && ['active', 'trialing'].includes(plan.subscription_status ?? '')

export function VoicesPage() {
  const t = usePluginI18n(PLUGIN_ID)
  const available = useValue($available)
  const availableError = useValue($availableError)
  const pin = useAgentPin()
  const { profile } = pin
  useEffect(() => { if ($available.get() !== null) void refreshAvailability(false) }, [])
  if (ambiguousRoute()) {
    return <Frame profile={profile}><p style={{ ...muted, padding: pad }}>{t('switchAgent')}</p></Frame>
  }
  if (available === false) {
    return (
      <Frame profile={profile}>
        <div style={{ padding: pad, maxWidth: 580 }}>
          <p style={{ ...muted, fontSize: 13, lineHeight: 1.5 }}>{t('checkPlugin')}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Button onClick={() => openSettings(pin, 'plugins')}>{t('openPlugins')}</Button>
            <Button onClick={() => void refreshAvailability()} variant="secondary">{t('checkAgain')}</Button>
          </div>
        </div>
      </Frame>
    )
  }
  if (available === null) {
    return (
      <Frame profile={profile}>
        {availableError ? (
          <div style={{ padding: pad }}>
            <ErrorState description={errorText(availableError)} title={t('unreachable', profile)}>
              <Button onClick={() => void refreshAvailability()} size="xs" variant="secondary">
                {t('checkAgain')}
              </Button>
            </ErrorState>
          </div>
        ) : (
          <Rows />
        )}
      </Frame>
    )
  }
  if (!available.key) {
    return (
      <Frame profile={profile}>
        <Onboarding profile={profile} operator={available.account === false} freeModel={available.free_model} />
      </Frame>
    )
  }
  // Keyed by agent: switching agents resets searches, uploads and design candidates.
  return <Body key={agentKey(pin) + ':' + currentAgentEpoch()} pin={pin} />
}

function Frame({ children, profile, tabs }: { children: ReactNode; profile: string; tabs?: ReactNode }) {
  const t = usePluginI18n(PLUGIN_ID)
  const { connectionId } = useAgentPin()
  const selectedTab = useValue($tab)
  const [machine, setMachine] = useState<{ id: string; label: string }>()
  useEffect(() => {
    let active = true
    if (connectionId) void host.connections?.().then(rows => {
      const match = rows.find(row => row.id === connectionId)
      if (active && match) setMachine({ id: match.id, label: match.label })
    }, () => undefined)
    return () => { active = false }
  }, [connectionId])
  return (
    <div data-fish-voices="" style={{ containerType: 'inline-size', display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0, maxWidth: 960, width: '100%', marginInline: 'auto', overflowWrap: 'anywhere' }}>
      <style>{`
        [data-fish-voices] > * { --fish-gutter: clamp(12px, 4cqi, 24px) }
        [data-fish-voices] .fish-row { grid-template-columns: 36px minmax(0, 1fr) auto }
        [data-fish-voices] .fish-tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 8px }
        [data-fish-voices] .fish-preview:not(:focus-within) > span { visibility: hidden }
        [data-fish-voices] .fish-actions button { min-height: 26px }
        [data-fish-voices] .fish-actions button[data-selected] { opacity: 1 !important; color: var(--ui-text-primary); white-space: normal; height: auto }
        @container (max-width: 36rem) {
          [data-fish-voices] .fish-row { grid-template-columns: 36px minmax(0, 1fr) }
          [data-fish-voices] .fish-actions { grid-column: 1 / -1; justify-content: flex-end }
        }
        @container (max-width: 30rem) {
          [data-fish-voices] .fish-tabs > div { width: 100%; display: flex; flex-wrap: wrap }
          [data-fish-voices] .fish-tabs > div button { flex: 1 0 auto; min-height: 28px; line-height: 1.3; max-width: 100%; white-space: normal }
        }
      `}</style>
      <header style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gap: 12, padding: '16px var(--fish-gutter) 12px' }}>
        <div style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Codicon name="unmute" size={18} />
          <h1 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>{t('title')}</h1>
          <Badge variant="muted">{t('poweredBy')}</Badge>
          {tabs && <Button aria-pressed={selectedTab === 'setup'} variant={selectedTab === 'setup' ? 'secondary' : 'ghost'}
            style={{ marginInlineStart: 'auto' }} size="xs" onClick={() => $tab.set('setup')}>
            <Codicon name="settings-gear" />{t('voiceSettings')}
          </Button>}
        </div>
        <div className="fish-tabs">
          {tabs}
          <span style={{ ...muted, fontSize: 12, marginInlineStart: 'auto', minWidth: 0, maxWidth: '100%' }}>
            <bdi>{profile || 'default'}</bdi>
            {connectionId && <> · <bdi>{machine?.id === connectionId ? machine.label : connectionId}</bdi></>}
          </span>
        </div>
      </header>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingBottom: 24 }}>{children}</div>
    </div>
  )
}

// freeModel is required (undefined allowed) so every caller passes the /available phase; an omitted prop advertised the free model after it ended.
export function Onboarding({ profile, operator, freeModel }: { profile: string; operator: boolean; freeModel: string | undefined }) {
  const t = usePluginI18n(PLUGIN_ID)
  const pin = useAgentPin()
  const open = (url: string) => void pluginCtx().os.openExternal(url)
  return (
    <div style={{ padding: pad }}>
      <div style={{ ...card, maxWidth: 560 }}>
        <h2 style={{ fontSize: 15, fontWeight: 600, margin: '0 0 6px' }}>{operator ? t('operatorOnboardTitle') : t('onboardTitle')}</h2>
        <p style={{ ...muted, fontSize: 13, lineHeight: 1.5, margin: '0 0 12px' }}>{operator ? t('operatorOnboardBody') : <>{t('onboardBody', profile)}{freeModel !== 'ended' && <> {t('onboardFreeModel')}</>}</>}</p>
        {!operator && <ol style={{ fontSize: 13, lineHeight: 1.8, listStyle: 'decimal', margin: '0 0 14px', paddingInlineStart: 20 }}>
          <li>{t('onboardStep1')}</li>
          <li>{t(hasAgentSettings() ? 'onboardAgentKey' : 'onboardStep2')}</li>
        </ol>}
        {!operator && <ActivationOptions />}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {!operator && <><Button onClick={() => openSettings(pin, 'key')}>{t('enterKey')}</Button>
          <Button onClick={() => open(LINKS.keys)} variant="secondary">
            {t('getKey')}
          </Button></>}
          <Button onClick={() => void refreshAvailability()} variant="ghost">
            {t('checkAgain')}
          </Button>
        </div>
      </div>
    </div>
  )
}

function Body({ pin }: { pin: AgentPin }) {
  const t = usePluginI18n(PLUGIN_ID)
  const selected = useValue($tab)
  const available = useValue($available)
  const operator = available && available.account === false
  // An operator's account spans its agents: its balance and its own voices are not this agent's to show.
  const hidden = operator && (selected === 'account' || selected === 'mine')
  const tab = hidden ? 'library' : selected
  useEffect(() => { if (hidden) $tab.set('library') }, [hidden])
  const tabs = (
    <SegmentedControl
      sizing="content"
      onChange={(id: typeof tab) => $tab.set(id)}
      options={(['library', 'mine', 'create', 'account'] as const).filter(id => !operator || (id !== 'account' && id !== 'mine')).map(id => ({ id, label: t(`tabs.${id}`) }))}
      value={tab}
    />
  )
  useEffect(() => () => releasePlayback(), [tab])
  return (
    <Frame profile={pin.profile} tabs={tabs}>
      {available && available.setup && (tab === 'library' || tab === 'mine' || tab === 'setup') &&
        <ProviderSummary key={tab} pin={pin} setup={available.setup} expanded={tab === 'setup'} />}
      {tab === 'setup' && <div style={{ padding: pad }}><SettingsPage embedded /></div>}
      {tab === 'library' && <Library pin={pin} />}
      {tab === 'mine' && <MyVoices pin={pin} />}
      <CreateTab active={tab === 'create'} pin={pin} />
      {tab === 'account' && <AccountTab pin={pin} />}
    </Frame>
  )
}

function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}

function useFavourites(pin: AgentPin) {
  useValue($favouritesRevision)
  const list = readFavourites(pin)
  const toggle = (voice: Voice) => {
    // Read storage again: a delete may have changed it since this render.
    const current = readFavourites(pin)
    writeFavourites(
      pin,
      current.some(f => f.id === voice.id)
        ? current.filter(f => f.id !== voice.id)
        : [...current, { author: voice.author, id: voice.id, languages: voice.languages, title: voice.title }]
    )
  }
  return { has: (id: string) => list.some(f => f.id === id), list, toggle }
}

function Library({ pin }: { pin: AgentPin }) {
  const t = usePluginI18n(PLUGIN_ID)
  const billedNote = useAccountText('billedNote', 'operatorBilledNote')
  const [text, setText] = useState('')
  const [language, setLanguage] = useState('any')
  const [page, setPage] = useState(1)
  const [favouritesOnly, setFavouritesOnly] = useState(false)
  const q = useDebounced(text.trim(), 350)
  const favourites = useFavourites(pin)
  useEffect(() => setPage(1), [q, language])
  const voices = useQuery({
    enabled: !favouritesOnly,
    queryFn: () => readFor<VoicesResponse>(pin, query('/voices', { language: language === 'any' ? undefined : language, page, q })),
    queryKey: ['fish-audio', agentKey(pin), 'voices', q, language, page],
    retry: false,
    staleTime: 60_000
  })
  const list = favouritesOnly ? favourites.list : voices.data?.items
  const more = !favouritesOnly && hasMore(voices.data?.items.length, page, voices.data?.total)
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12, padding: pad }}>
      <div style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ flex: '1 1 190px', minWidth: 0 }}>
          <SearchField aria-label={t('search')} variant="box" escapeClears onChange={(v: string) => setText(clamp(v, LIMITS.search))} placeholder={t('search')} value={text} />
        </div>
        <div style={{ width: 160, maxWidth: '100%' }}>
          <Select onValueChange={setLanguage} value={language}>
            <SelectTrigger aria-label={t('language')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="any">{t('anyLanguage')}</SelectItem>
              {LANGUAGES.map(code => (
                <SelectItem key={code} value={code}>
                  {t(`languages.${code}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button aria-pressed={favouritesOnly} onClick={() => setFavouritesOnly(!favouritesOnly)} size="xs" variant={favouritesOnly ? 'secondary' : 'ghost'}>
          <Codicon name={favouritesOnly ? 'star-full' : 'star-empty'} />
          {t('favouritesOnly')}
        </Button>
      </div>
      <PreviewTextField pin={pin} />
      <BilledNote text={billedNote} />
      {!favouritesOnly && voices.error ? (
        <LoadError error={voices.error} onRetry={() => void voices.refetch()} />
      ) : !list ? (
        <Rows />
      ) : list.length === 0 ? (
        favouritesOnly ? <EmptyState description={t('noFavouritesHint')} title={t('noFavourites')} /> : <EmptyState title={t('noVoices')} />
      ) : (
        <VoiceList favourites={favourites} pin={pin} voices={list} />
      )}
      {!favouritesOnly && <Pager more={more} page={page} setPage={setPage} />}
    </div>
  )
}

function PreviewTextField({ pin }: { pin: AgentPin }) {
  const t = usePluginI18n(PLUGIN_ID)
  const text = useValue($previewText)[agentKey(pin)] ?? ''
  return (
    <div className="fish-preview" style={{ display: 'grid', gap: 4 }}>
      <Input aria-label={t('previewText')}
        onChange={(e: { target: { value: string } }) => $previewText.set({ ...$previewText.get(), [agentKey(pin)]: clamp(e.target.value, LIMITS.previewText) })}
        placeholder={t('previewTextPlaceholder')} value={text} />
      <span style={{ ...muted, fontSize: 12 }}>{t('previewTextHint', LIMITS.previewText)}</span>
    </div>
  )
}

/** The gateway serves pages 1–50 of 20 voices. */
const PAGE_SIZE = 20
const LAST_PAGE = 50
const hasMore = (items: number | undefined, page: number, total: number | string | undefined) => {
  if ((typeof total === 'number' && Number.isFinite(total)) || (typeof total === 'string' && /^\d+$/.test(total))) {
    return page * PAGE_SIZE < Number(total) && page < LAST_PAGE
  }
  return (items ?? 0) >= PAGE_SIZE && page < LAST_PAGE
}

function Pager({ page, more, setPage }: { page: number; more: boolean; setPage: (page: number) => void }) {
  const t = usePluginI18n(PLUGIN_ID)
  if (page <= 1 && !more) return null
  return (
    <div style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }}>
      <Button disabled={page <= 1} onClick={() => setPage(page - 1)} size="xs" variant="ghost">
        {t('prev')}
      </Button>
      <span style={{ ...muted, fontSize: 12 }}>{t('pageOf', page)}</span>
      <Button disabled={!more} onClick={() => setPage(page + 1)} size="xs" variant="ghost">
        {t('next')}
      </Button>
    </div>
  )
}

const inFlightPreviews = new Map<string, { key: string; epoch: number }>()

/** The passage previews read, per agent, shared by the Library and My voices tabs for this window; empty plays the
 *  gateway's default line. Each distinct text is a separate billed preview and a separate cached replay. */
export const $previewText = atom<Record<string, string>>({})
const previewTextFor = (pin: AgentPin) => ($previewText.get()[agentKey(pin)] ?? '').trim()
const previewBase = (pin: AgentPin, voiceId: string) => `preview:${agentKey(pin)}:${voiceId}`
const previewKey = (base: string, text: string) => {
  const available = $available.get()
  const setup = available && available.setup
  return setup ? `${base}#${JSON.stringify([setup.model, setup.speed, text])}` : text ? `${base}:${text}` : base
}
const previewCached = (pin: AgentPin, voiceId: string) => !!cachedPreview(previewKey(previewBase(pin, voiceId), previewTextFor(pin)))
/** The preview of this voice that is playing, whatever text it read: its row keeps one Stop control. */
const playingFor = (playing: null | string, base: string) =>
  playing === base || !!playing?.startsWith(`${base}:`) || !!playing?.startsWith(`${base}#`)

/** The voice whose Use is in flight, per agent. One at a time: two in flight could land in either order, on the
 *  gateway and on the page. */
const $usePending = atom<Record<string, string>>({})

/** Play a billed preview of a voice, or replay one already fetched in this window. */
export async function previewVoice(pin: AgentPin, voiceId: string) {
  if (ambiguousRoute() || !samePin(currentPin(), pin)) return host.notify({ kind: 'error', message: pluginCtx().i18n.t('agentChangedNothingSent') })
  const text = previewTextFor(pin)
  const base = previewBase(pin, voiceId)
  const key = previewKey(base, text)
  if (playingFor($playing.get(), base)) return stop()
  const cached = cachedPreview(key)
  const owner = currentAgentEpoch()
  const request = `${owner}:${base}`
  const pending = inFlightPreviews.get(request)
  if (!cached && pending && pending.key !== key) return  // one billed preview per voice at a time
  stop()
  if (cached) return play(key, cached.audio, cached.mime)
  if (pending) {
    pending.epoch = playbackEpoch()  // A → B → A while A is still loading: reuse A
    return
  }
  const choice = { key, epoch: playbackEpoch() }
  inFlightPreviews.set(request, choice)
  try {
    const res = await post<{ audio: string; mime: string }>('/preview', text ? { voice: voiceId, text } : { voice: voiceId })
    if (currentAgentEpoch() !== owner || ambiguousRoute() || !samePin(currentPin(), pin)) return
    rememberPreview(key, res)
    // A superseded preview can be replayed for free, but cannot interrupt a more recent choice.
    if (playbackEpoch() === choice.epoch) play(key, res.audio, res.mime)
    void refreshAvailability()
  } catch (error) {
    if (currentAgentEpoch() === owner && playbackEpoch() === choice.epoch) throw error
  } finally {
    inFlightPreviews.delete(request)
  }
}

function VoiceList({ voices, pin, favourites, onDelete, onEdit }: {
  voices: Voice[]
  pin: AgentPin
  favourites?: ReturnType<typeof useFavourites>
  onDelete?: (voice: Voice) => void
  onEdit?: (voice: Voice) => void
}) {
  const t = usePluginI18n(PLUGIN_ID)
  const billedNote = useAccountText('billedNote', 'operatorBilledNote')
  const playing = useValue($playing)
  useValue($previewRevision)
  useValue($previewText)
  const [busy, setBusy] = useState<null | string>(null)
  const available = useValue($available)
  const setup = available ? available.setup : undefined
  const saved = available && (setup ? setup.voice : available.lastSave?.voice)
  const active = available && (setup ? setup.fish_tts : available.lastSave?.active)
  const pendingUse = useValue($usePending)[agentKey(pin)]
  const run = async (id: string, action: () => Promise<unknown>) => {
    if (!samePin(currentPin(), pin)) return host.notify({ kind: 'error', message: pluginCtx().i18n.t('agentChangedNothingSent') })
    setBusy(id)
    try {
      await action()
    } catch (error) {
      if (samePin(currentPin(), pin)) host.notify({ kind: 'error', message: errorText(error) })
    } finally {
      if (samePin(currentPin(), pin)) setBusy(previous => previous === id ? null : previous)
    }
  }
  const use = async (voice: Voice) => {
    const agent = agentKey(pin)
    if ($usePending.get()[agent] || setup?.voice_managed || ambiguousRoute()) return
    const epoch = currentAgentEpoch()
    $usePending.set({ ...$usePending.get(), [agent]: voice.id })
    try {
      await run(`use:${voice.id}`, async () => {
        const res = await post<{ message: string; provider?: string | null; operator_pinned?: boolean; setup?: VoiceSetup }>('/use', { voice: voice.id })
        const current = $available.get()
        if (!current || !samePin(currentPin(), pin) || epoch !== currentAgentEpoch()) return
        const speaks = res.setup ? res.setup.fish_tts && res.setup.voice === voice.id
          : res.provider === null || (res.provider === undefined && res.message === 'Saved.')
        $available.set(res.setup ? { ...current, setup: res.setup }
          : { ...current, setup: undefined, lastSave: { voice: voice.id, active: speaks } })
        void refreshAvailability(false)
        const i18n = pluginCtx().i18n
        // Gateways before 1.2.0 send only an English message.
        const note = res.provider
          ? ` ${i18n.t(res.operator_pinned || res.setup?.tts_managed ? 'useProviderByOperator' : res.setup ? 'switchSpeech' : 'useOtherProvider',
            res.setup ? providerName(res.provider) : res.provider)}`
          : res.provider === undefined && res.message && res.message !== 'Saved.' ? ` ${res.message.replace(/^Saved\.\s*/, '')}` : ''
        host.notify({ kind: 'success', message: (speaks ? i18n.t('usedVoice', voice.title, pin.profile) : i18n.t('savedVoice', voice.title)) + note })
      })
    } finally {
      const { [agent]: mine, ...rest } = $usePending.get()
      if (mine === voice.id) $usePending.set(rest)
    }
  }
  return (
    <div style={{ border: '1px solid var(--ui-stroke-tertiary)', borderRadius: 6 }}>
      {voices.map((voice, i) => {
        const isPlaying = playingFor(playing, previewBase(pin, voice.id))
        const replay = previewCached(pin, voice.id)
        const selected = saved === voice.id
        // Each part is its own bidi island, so Latin names, counts and descriptions keep their order in Arabic.
        const parts = [voice.author, (voice.languages ?? []).join(', '), voice.task_count ? t('uses', voice.task_count) : '', voice.description]
          .filter(Boolean)
          .map((part, j, all) => (
            <span key={j}>
              {j ? (j === all.length - 1 && voice.description ? ' — ' : ' · ') : ''}
              <bdi>{part}</bdi>
            </span>
          ))
        return (
          <div
            key={voice.id}
            className="fish-row"
            data-fish-voice={voice.id}
            style={{
              alignItems: 'center',
              borderTop: i ? '1px solid var(--ui-stroke-tertiary)' : 0,
              display: 'grid',
              gap: 12,
              padding: '10px 12px'
            }}
          >
            <Avatar title={voice.title} />
            <div style={{ minWidth: 0 }}>
              {/* <bdi> isolates an RTL title without the row taking its direction (dir="auto" would right-align it). */}
              <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <bdi>{voice.title}</bdi>
              </div>
              <div style={{ ...muted, fontSize: 12, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {parts}
              </div>
            </div>
            <div className="fish-actions" style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <Button
                aria-label={t(isPlaying ? 'stopVoice' : replay ? 'replayVoice' : 'previewVoice', voice.title)}
                loading={busy === `play:${voice.id}`}
                onClick={() => void run(`play:${voice.id}`, () => previewVoice(pin, voice.id))}
                size="xs"
                title={isPlaying ? t('stop') : replay ? t('replayVoice', voice.title) : billedNote}
                variant="secondary"
              >
                <Codicon name={isPlaying ? 'debug-stop' : 'play'} />
                {t(isPlaying ? 'stop' : replay ? 'replay' : 'preview')}
              </Button>
              <Button
                disabled={selected || setup?.voice_managed || (pendingUse !== undefined && pendingUse !== voice.id)}
                data-selected={selected ? 'true' : undefined}
                title={setup?.voice_managed ? t('settings.managed') : undefined}
                loading={pendingUse === voice.id}
                onClick={() => void use(voice)}
                size="xs"
                variant={selected ? 'ghost' : 'default'}
              >
                {selected && active && <Codicon name="check" />}
                {t(selected ? active ? 'inUse' : 'savedForFish' : 'use')}
              </Button>
              {favourites && (
                <Button
                  aria-label={t(favourites.has(voice.id) ? 'unfavouriteVoice' : 'favouriteVoice', voice.title)}
                  onClick={() => favourites.toggle(voice)}
                  size="icon-xs"
                  style={{ color: favourites.has(voice.id) ? 'var(--ui-orange)' : undefined }}
                  variant="ghost"
                >
                  <Codicon name={favourites.has(voice.id) ? 'star-full' : 'star-empty'} />
                </Button>
              )}
              {onEdit && (
                <Button aria-label={t('editVoice', voice.title)} onClick={() => onEdit(voice)} size="icon-xs" variant="ghost">
                  <Codicon name="edit" />
                </Button>
              )}
              {onDelete && (
                <Button aria-label={t('deleteVoice', voice.title)} onClick={() => onDelete(voice)} size="icon-xs" variant="ghost">
                  <Codicon name="trash" />
                </Button>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Avatar({ title }: { title: string }) {
  const hue = [...title].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 360
  return (
    <div
      aria-hidden
      style={{
        alignItems: 'center',
        background: `hsl(${hue} 55% 45% / 0.18)`,
        borderRadius: '50%',
        color: `hsl(${hue} 60% 55%)`,
        display: 'flex',
        fontSize: 14,
        fontWeight: 600,
        height: 36,
        justifyContent: 'center',
        width: 36
      }}
    >
      {(title.trim()[0] ?? '?').toUpperCase()}
    </div>
  )
}

function MyVoices({ pin }: { pin: AgentPin }) {
  const t = usePluginI18n(PLUGIN_ID)
  const billedNote = useAccountText('billedNote', 'operatorBilledNote')
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const queryKey = ['fish-audio', agentKey(pin), 'mine']
  const voices = useQuery({
    queryFn: () => readFor<VoicesResponse>(pin, query('/voices', { page, self: 'true' })),
    queryKey: [...queryKey, page],
    retry: false,
    staleTime: 30_000
  })
  const [target, setTarget] = useState<null | Voice>(null)
  const [editing, setEditing] = useState<null | Voice>(null)
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 12, padding: pad }}>
      <PreviewTextField pin={pin} />
      <BilledNote text={billedNote} />
      {voices.error ? (
        <LoadError error={voices.error} onRetry={() => void voices.refetch()} />
      ) : !voices.data ? (
        <Rows n={3} />
      ) : voices.data.items.length === 0 ? (
        <EmptyState description={t('mineEmptyHint')} title={t('mineEmpty')} />
      ) : (
        <VoiceList onDelete={setTarget} onEdit={setEditing} pin={pin} voices={voices.data.items} />
      )}
      <Pager more={hasMore(voices.data?.items.length, page, voices.data?.total)} page={page} setPage={setPage} />
      <DeleteDialog pin={pin} onClose={() => setTarget(null)} onDeleted={() => void client.invalidateQueries({ queryKey })} voice={target} />
      {editing && <EditDialog key={editing.id} pin={pin} voice={editing} onClose={() => setEditing(null)} onUpdated={() => void client.invalidateQueries({ queryKey: ['fish-audio', agentKey(pin)] })} />}
    </div>
  )
}

function EditDialog({ pin, voice, onClose, onUpdated }: { pin: AgentPin; voice: Voice; onClose: () => void; onUpdated: () => void }) {
  const t = usePluginI18n(PLUGIN_ID)
  const [original, setOriginal] = useState(voice)
  const [title, setTitle] = useState(voice.title ?? '')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  // A failed detail read keeps its message while the user types: it explains the disabled description box.
  const [loadError, setLoadError] = useState<unknown>(null)
  useEffect(() => {
    let active = true
    void readFor<{ voice: Voice }>(pin, `/voices/${encodeURIComponent(voice.id)}`).then(res => {
      if (!active) return
      setOriginal(res.voice)
      setTitle(res.voice.title ?? '')
      setDescription(res.voice.description ?? '')
      setLoaded(true)
    }).catch(error => { if (active) setLoadError(error) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [pin.connectionId, pin.profile, voice.id])
  const fields = {
    ...(title.trim() !== (original.title ?? '').trim() ? { title: title.trim() } : {}),
    ...(loaded && description !== (original.description ?? '') ? { description } : {})
  }
  // A longer description set elsewhere is never cut: it blocks Save only when it would be sent.
  const tooLong = 'description' in fields && [...description].length > LIMITS.description
  const disabled = loading || busy || !title.trim() || tooLong || !Object.keys(fields).length
  const save = async () => {
    if (!samePin(currentPin(), pin)) return host.notify({ kind: 'error', message: pluginCtx().i18n.t('agentChangedNothingSent') })
    if (disabled) return
    setBusy(true)
    try {
      const result = await patchVoice(pin, voice.id, fields)
      const updatedTitle = result.title ?? original.title
      const favourites = readFavourites(pin)
      if (favourites.some(f => f.id === voice.id)) writeFavourites(pin, favourites.map(f => f.id === voice.id ? { ...f, title: updatedTitle } : f))
      onUpdated()
      if (!samePin(currentPin(), pin)) return
      host.notify({ kind: 'success', message: pluginCtx().i18n.t('voiceUpdated', updatedTitle) })
      onClose()
    } catch (error) {
      if (samePin(currentPin(), pin)) setError(error)
    } finally {
      if (samePin(currentPin(), pin)) setBusy(false)
    }
  }
  return (
    <Dialog open onOpenChange={(open: boolean) => !open && !busy && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle><bdi>{t('editTitle', voice.title)}</bdi></DialogTitle></DialogHeader>
        {loading && <Rows n={1} />}
        {loadError !== null && <p role="alert">{errorText(loadError)}</p>}
        {error !== null && <p role="alert">{errorText(error)}</p>}
        <label style={{ display: 'grid', fontSize: 12, gap: 6 }}>{t('voiceTitle')}
          <Input required disabled={loading || busy} value={title} onChange={(e: { target: { value: string } }) => { setError(null); setTitle(clamp(e.target.value, LIMITS.title)) }} />
        </label>
        <label style={{ display: 'grid', fontSize: 12, gap: 6 }}>{t('descriptionOptional')}
          <Textarea disabled={!loaded || busy} value={description} onChange={(e: { target: { value: string } }) => { setError(null); setDescription(e.target.value) }} />
        </label>
        {tooLong && <p role="alert" style={{ color: 'var(--ui-orange)', fontSize: 12, margin: 0 }}>{t('descriptionTooLong', LIMITS.description)}</p>}
        <DialogFooter>
          <Button disabled={busy} onClick={onClose} variant="ghost">{t('cancel')}</Button>
          <Button disabled={disabled} loading={busy} onClick={() => void save()}>{t('save')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DeleteDialog({ pin, voice, onClose, onDeleted }: { pin: AgentPin; voice: null | Voice; onClose: () => void; onDeleted: () => void }) {
  const t = usePluginI18n(PLUGIN_ID)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => setTyped(''), [voice])
  const confirm = async () => {
    if (!voice) return
    if (!samePin(currentPin(), pin)) return host.notify({ kind: 'error', message: pluginCtx().i18n.t('agentChangedNothingSent') })
    setBusy(true)
    try {
      await call(`/voices/${encodeURIComponent(voice.id)}`, { method: 'DELETE', timeoutMs: 60_000 })
      forgetFavourite(pin, voice.id)  // gone from that agent's account, whichever agent is selected now
      if (!samePin(currentPin(), pin)) return
      host.notify({ kind: 'success', message: pluginCtx().i18n.t('deleted', voice.title) })
      onDeleted()
      onClose()
    } catch (error) {
      if (samePin(currentPin(), pin)) host.notify({ kind: 'error', message: errorText(error) })
    } finally {
      if (samePin(currentPin(), pin)) setBusy(false)
    }
  }
  return (
    <Dialog onOpenChange={(open: boolean) => !open && onClose()} open={voice !== null}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{voice ? t('deleteTitle', voice.title) : ''}</DialogTitle>
        </DialogHeader>
        <p style={{ ...muted, fontSize: 13, lineHeight: 1.5, margin: 0 }}>{t('deleteBody')}</p>
        <label style={{ display: 'grid', fontSize: 12, gap: 6 }}>
          {voice ? t('deleteConfirmLabel', voice.title) : ''}
          <Input aria-label={voice ? t('deleteConfirmLabel', voice.title) : ''} onChange={(e: { target: { value: string } }) => setTyped(e.target.value)} value={typed} />
        </label>
        <DialogFooter>
          <Button onClick={onClose} variant="ghost">
            {t('cancel')}
          </Button>
          <Button disabled={!voice || typed !== voice.title} loading={busy} onClick={() => void confirm()} variant="destructive">
            {t('delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AccountTab({ pin }: { pin: AgentPin }) {
  const t = usePluginI18n(PLUGIN_ID)
  const account = useQuery({
    queryFn: () => readFor<Account>(pin, '/account'),
    queryKey: ['fish-audio', agentKey(pin), 'account'],
    retry: false,
    staleTime: 30_000
  })
  useEffect(() => {
    if (account.data && samePin(currentPin(), pin)) $account.set(account.data)
  }, [account.data])
  const open = (url: string) => void pluginCtx().os.openExternal(url)
  if (account.error) return <div style={{ padding: pad }}><LoadError error={account.error} onRetry={() => void account.refetch()} /></div>
  const data = account.data
  if (!data) return <Rows n={2} />
  const plan = data.package
  return (
    <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', maxWidth: 820, padding: pad }}>
      <div style={card}>
        <div style={{ ...muted, fontSize: 12 }}>{t('apiCredit')}</div>
        <div style={{ color: data.low ? 'var(--ui-orange)' : undefined, fontSize: 28, fontVariantNumeric: 'tabular-nums', fontWeight: 600, margin: '4px 0 8px' }}>
          {t('usd', data.credit)}
        </div>
        {data.low && <p style={{ color: 'var(--ui-orange)', fontSize: 12, margin: '0 0 8px' }}>{t('lowCredit')}</p>}
        <div style={{ ...muted, fontSize: 12, lineHeight: 1.7 }}>
          <div>
            {t('topUpsLine', data.cumulative_top_up)}
          </div>
          {data.has_free_credit && <div>{t('freeCredit')}</div>}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <Button onClick={() => open(data.links.top_up)}>{t('topUp')}</Button>
          <Button onClick={() => open(data.links.keys)} variant="ghost">
            {t('apiKeys')}
          </Button>
        </div>
      </div>
      <div style={card}>
        <div style={{ ...muted, fontSize: 12 }}>{t('plan')}</div>
        <div style={{ fontSize: 20, fontWeight: 600, margin: '4px 0 8px', textTransform: !data.package_unavailable && plan?.type ? 'capitalize' : 'none' }}>{data.package_unavailable ? t('planUnavailable') : plan?.type ?? t('noPlan')}</div>
        {plan && (
          <div style={{ ...muted, fontSize: 12, lineHeight: 1.7 }}>
            {typeof plan.total === 'number' && <div>{t('planBalance', Number(plan.balance ?? 0), plan.total)}</div>}
            {plan.finished_at && (
              <div>
                {t(renews(plan) ? 'renews' : 'periodEnds', String(plan.finished_at).slice(0, 10))}
              </div>
            )}
          </div>
        )}
        <p style={{ ...muted, fontSize: 12, lineHeight: 1.5 }}>{t('creditsSeparate')}</p>
        <Button onClick={() => open(data.links.plans)} variant="secondary">
          {t('plans')}
        </Button>
      </div>
    </div>
  )
}
