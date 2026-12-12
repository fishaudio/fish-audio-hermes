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
    if (provider === 'gpt-live') return 'GPT-Live'
    return providerName(provider)
  }
  const item = (key: Service | 'mode', title: string) => {
    const managed = key !== 'mode' && setup[`${key}_managed`]
    const fish = key !== 'mode' && setup[`fish_${key}`]
    return (
      <div style={{ display: 'grid', alignContent: 'start', justifyItems: 'start', gap: 4 }}>
        <span style={muted}>{title}</span>
        <strong style={{ fontWeight: 550 }}><bdi>{fish ? 'Fish Audio' : display(setup[key])}</bdi></strong>
        {expanded && (managed ? <span style={muted}>{t('settings.managed')}</span>
          : key === 'mode' ? <Button size="xs" variant="secondary" onClick={() => openSettings(pin, 'voice')}>{t('hermesVoice')}</Button>
          : !fish && setup[key] !== 'disabled' && (
            <Button disabled={!!pending} size="xs" variant="secondary"
              onClick={() => { setError(null); setPending({ service: key, previous: setup[key] }) }}>
              {t(key === 'tts' ? 'selectSpeech' : 'selectDictation')}
            </Button>
          ))}
      </div>
    )
  }
  return (
    <section aria-label={t('voiceSettings')} style={{ ...card, padding: '12px 14px', margin: '0 var(--fish-gutter) 16px', fontSize: 12 }}>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, ' + (expanded ? 196 : 92) + 'px), 1fr))' }}>
        {item('tts', t('speech'))}
        {item('stt', t('dictation'))}
        {item('mode', t('conversation'))}
      </div>
      {!expanded && !setup.fish_tts && setup.voice &&
        <p style={{ ...muted, margin: '8px 0 0' }}>{t(setup.tts_managed ? 'useProviderByOperator' : 'switchSpeech', display(setup.tts))}</p>}
      {expanded && setup.mode === 'gpt-live' && <p style={{ ...muted, marginBottom: 0 }}>{t('gptLiveHint')}</p>}
      {expanded && pending && (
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
      {expanded && error != null && <p role="alert">
        {error instanceof ApiError && ['provider_changed', 'stt_disabled'].includes(error.kind) ? t('providerChanged') : errorText(error)}
      </p>}
    </section>
  )
}
