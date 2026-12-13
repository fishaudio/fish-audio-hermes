import { Button, host, usePluginI18n, useValue } from '@hermes/plugin-sdk'
import { useState } from 'react'

import {
  $available, type AgentPin, ambiguousRoute, ApiError, currentAgentEpoch, currentPin, errorText,
  pluginCtx, post, refreshAvailability, samePin, type VoiceSetup
} from './api'
import { openSettings, PLUGIN_ID } from './strings'
import { card, muted } from './ui'

type Service = 'tts' | 'stt'

export const providerName = (provider: string) => provider === 'edge' ? 'Edge' : provider

/** Hermes's live voice engines, by `voice.voice_chat_mode`. Product names are not translated. */
const LIVE_VOICES: Record<string, string> = {
  'gpt-live': 'GPT-Live', 'grok-live': 'Grok Voice', 'gemini-live': 'Gemini Live', 'elevenlabs-live': 'ElevenLabs Realtime'
}

/** For any mode but `chained`: the conversation may not use this profile's speech and dictation providers. */
export function ConversationHint({ mode }: { mode: string }) {
  const t = usePluginI18n(PLUGIN_ID)
  return <>{mode === 'auto' ? t('autoVoiceHint') : t('liveVoiceHint', LIVE_VOICES[mode] ?? mode)}</>
}

/** One explicit change per confirmation. Keep the provider visible at the time of consent
 *  so a concurrent config change cannot silently replace a different provider. */
export function ProviderSummary({ pin, setup, expanded }: { pin: AgentPin; setup: VoiceSetup; expanded: boolean }) {
  const t = usePluginI18n(PLUGIN_ID)
  const available = useValue($available)
  const [pending, setPending] = useState<{ service: Service; previous: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const epoch = currentAgentEpoch()
  const current = () => epoch === currentAgentEpoch() && samePin(pin, currentPin()) && !ambiguousRoute()
  const change = async () => {
    if (!pending || busy || !current()) return
    setBusy(true)
    const { service, previous } = pending
    try {
      const response = await post<{ setup: VoiceSetup }>('/settings', {
        select_provider: service, expected_provider: previous, confirm: true
      })
      const state = $available.get()
      if (!current() || !state) return
      $available.set({ ...state, setup: response.setup })
      host.notify({ kind: 'success', message: pluginCtx().i18n.t(service === 'tts' ? 'speechEnabled' : 'dictationEnabled') })
    } catch (failure) {
      if (current()) setError(failure)
    } finally {
      if (current()) {
        setPending(null)
        setBusy(false)
        void refreshAvailability(false)
      }
    }
  }
  const display = (provider: string) => {
    if (provider === 'auto' || provider === 'disabled' || provider === 'chained') return t(provider)
    return LIVE_VOICES[provider] ?? providerName(provider)
  }
  const providerControl = (service: Service) => {
    if (setup[`${service}_managed`]) {
      return <span style={muted}>{expanded ? t('settings.managed') : t('useProviderByOperator', display(setup.tts))}</span>
    }
    if (setup[`fish_${service}`] || setup[service] === 'disabled') return null
    return (
      <Button disabled={!!pending} size={expanded ? 'xs' : 'sm'} variant={expanded ? 'secondary' : 'default'}
        onClick={() => { setError(null); setPending({ service, previous: setup[service] }) }}>
        {t(service === 'tts' ? 'selectSpeech' : 'selectDictation')}
      </Button>
    )
  }
  const item = (key: Service | 'mode', title: string) => {
    const fish = key !== 'mode' && setup[`fish_${key}`]
    return (
      <div style={{ display: 'grid', alignContent: 'start', justifyItems: 'start', gap: 4 }}>
        <span style={muted}>{title}</span>
        <strong style={{ fontWeight: 550 }}><bdi>{fish ? 'Fish Audio' : display(setup[key])}</bdi></strong>
        {expanded && (key === 'mode'
          ? <Button size="xs" variant="secondary" onClick={() => openSettings(pin, 'voice')}>{t('hermesVoice')}</Button>
          : providerControl(key))}
      </div>
    )
  }
  const shortcut = !expanded && !pending && !setup.fish_tts && providerControl('tts')
  return (
    <section aria-label={t('voiceSettings')} style={{ ...card, padding: '12px 14px', margin: '0 var(--fish-gutter) 16px', fontSize: 12 }}>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ' + (expanded ? 196 : 92) + 'px), 1fr))' }}>
        {item('tts', t('speech'))}
        {item('stt', t('dictation'))}
        {item('mode', t('conversation'))}
      </div>
      {shortcut && (
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {shortcut}
          {setup.voice && !setup.tts_managed && <span style={muted}>{t('switchSpeech', display(setup.tts))}</span>}
        </div>
      )}
      {(expanded || pending) && setup.mode !== 'chained' && <p style={{ ...muted, marginBottom: 0 }}><ConversationHint mode={setup.mode} /></p>}
      {pending && (
        <div style={{ paddingTop: 12 }} role="group" aria-label={t('confirm')}>
          <p style={{ margin: '0 0 8px' }}>
            {t(pending.service === 'tts' ? 'replaceSpeech' : 'replaceDictation', display(pending.previous), pin.profile)}
            {available && available.account && <> {t('providerCost')}</>}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <Button loading={busy} size="xs" onClick={() => void change()}>{t('confirm')}</Button>
            <Button disabled={busy} size="xs" variant="ghost" onClick={() => setPending(null)}>{t('cancel')}</Button>
          </div>
        </div>
      )}
      {error != null && <p role="alert">
        {error instanceof ApiError && ['provider_changed', 'stt_disabled'].includes(error.kind) ? t('providerChanged') : errorText(error)}
      </p>}
    </section>
  )
}
