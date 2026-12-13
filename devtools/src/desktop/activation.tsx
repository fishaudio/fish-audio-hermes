// A settings event is only a wake-up. Activation requires a keyless → keyed
// transition on the same agent, followed by a successful gateway verification.
import { atom, Checkbox, host, usePluginI18n, useValue } from '@hermes/plugin-sdk'

import {
  type Account, ambiguousRoute, ApiError, type Availability, currentPin, errorText,
  pluginCtx, post, samePin, type VoiceSetup
} from './api'
import { ConversationHint, providerName } from './providers'
import { PLUGIN_ID } from './strings'
import { muted } from './ui'

type Choices = {
  setup: VoiceSetup
  speech: boolean
  dictation: boolean
  editedAt?: number
}

// The key form is a separate route. Keep only selections in memory, never the key.
const $choices = atom<Choices | null>(null)
const automatic = (s: VoiceSetup) => s.tts === 'edge' && s.tts_explicit === false
const selectable = (s: VoiceSetup, service: 'tts' | 'stt') =>
  !s[`fish_${service}`] && !s[`${service}_managed`] && s[service] !== 'disabled'

export function ActivationOptions() {
  const t = usePluginI18n(PLUGIN_ID)
  const choices = useValue($choices)
  if (!choices) return null
  const { setup } = choices
  const option = (key: 'speech' | 'dictation', label: string, provider: string | null) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
      <Checkbox aria-label={label} checked={choices[key]}
        style={choices[key] ? undefined : { borderColor: 'var(--ui-text-tertiary)' }}
        onCheckedChange={(checked: boolean) => {
          if ($choices.get() === choices) $choices.set({ ...choices, [key]: checked === true, editedAt: Date.now() })
        }} />
      <span>{label}{provider && <span style={muted}> · {t('replacesProvider', providerName(provider))}</span>}</span>
    </label>
  )
  return (
    <fieldset style={{ border: 0, padding: 0, margin: '0 0 14px', display: 'grid', gap: 8, fontSize: 13, minWidth: 0 }}>
      <legend style={{ padding: '0 0 8px', fontWeight: 550 }}>{t('afterVerification')}</legend>
      {selectable(setup, 'tts') && option('speech', t('selectSpeech'), automatic(setup) ? null : setup.tts)}
      {selectable(setup, 'stt') && option('dictation', t('selectDictation'), setup.stt === 'auto' ? null : setup.stt)}
      <span style={{ ...muted, fontSize: 12 }}>{t('providerCost')}</span>
      {setup.mode !== 'chained' && <span style={muted}><ConversationHint mode={setup.mode} /></span>}
    </fieldset>
  )
}

type Activation = { setup: VoiceSetup; account: Account }
const CHOICE_LIFETIME = 15 * 60_000

export function activationGate() {
  // A temporary scope failure, key rotation or visiting another agent must not re-arm a declined default.
  const seen = new Set<string>()
  let pending: Promise<Activation | undefined> | undefined
  let correction: Choices | undefined
  let generation = 0
  const reset = () => {
    generation++
    pending = undefined
    correction = undefined
    $choices.set(null)
  }
  const observe = (state: Partial<Availability>, settingsSaved: boolean) => {
    const pin = currentPin()
    const id = JSON.stringify([pin.connectionId, pin.profile])
    const first = !seen.has(id)
    seen.add(id)
    const setup = state.setup
    if (state.activation !== true || !setup || state.account !== true || typeof state.key !== 'boolean') {
      reset()
      return
    }
    const previous = $choices.get()
    if (!state.key) {
      if (!selectable(setup, 'tts') && !selectable(setup, 'stt')) {
        reset()
        return
      }
      const old = previous?.setup
      if (old && old.tts === setup.tts && old.stt === setup.stt && old.tts_explicit === setup.tts_explicit &&
          old.tts_managed === setup.tts_managed && old.stt_managed === setup.stt_managed && old.mode === setup.mode) return
      reset()
      $choices.set({ setup, speech: first && selectable(setup, 'tts') && automatic(setup), dictation: false })
      return
    }
    // Share a single verification across concurrent save, reconnect and focus events.
    if (pending) return pending
    const choice = previous ?? (settingsSaved ? correction : undefined)
    if (!choice) return
    $choices.set(null)
    correction = undefined
    if (!choice.speech && !choice.dictation) return
    if (choice.editedAt && Date.now() - choice.editedAt > CHOICE_LIFETIME) return
    const mine = generation
    const current = () => generation === mine && samePin(pin, currentPin()) && !ambiguousRoute()
    const t = pluginCtx().i18n.t
    const started = Date.now()
    pending = post<Activation>('/activate', {
      speech: choice.speech ? (automatic(choice.setup) ? 'default' : 'replace') : 'keep',
      expected_tts: choice.setup.tts, expected_stt: choice.setup.stt, dictation: choice.dictation
    }).then(result => {
      if (!current()) return
      const message = [choice.speech && t('speechEnabled'), choice.dictation && t('dictationEnabled')].filter(Boolean).join(' ')
      host.notify({ kind: 'success', message })
      return result
    }, error => {
      if (!current()) return
      // A mistyped key still counts as present. Retry on a corrective save, never on the poll timer.
      if (error instanceof ApiError && error.kind === 'credential') {
        correction = { ...choice, editedAt: choice.editedAt ?? started }
      }
      const message = error instanceof ApiError && ['provider_changed', 'stt_disabled'].includes(error.kind)
        ? t('providerChanged') : errorText(error)
      host.notify({ kind: 'error', message })
      return undefined
    }).finally(() => { if (generation === mine) pending = undefined })
    return pending
  }
  return { reset, observe }
}
