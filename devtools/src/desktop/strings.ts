import { host, usePluginI18n, useValue } from '@hermes/plugin-sdk'
import { $available, type AgentPin, ambiguousRoute, currentPin, pluginCtx, samePin } from './api'

export const PLUGIN_ID = 'fish-audio'
export const PAGE_PATH = '/fish-audio'

// The redesigned shell exposes its overview pane. The focus stores also exist on 0.21.7.
export const hasAgentSettings = () => !!host.state.activeOverviewKey

/** v1's agent page uses agentProfile and connection. Earlier shells adopt profile and may redirect to Capabilities. */
export function openSettings(pin: AgentPin, section: 'key' | 'plugins' | 'voice') {
  if (!samePin(pin, currentPin()) || ambiguousRoute()) {
    return host.notify({ kind: 'error', message: pluginCtx().i18n.t('agentChangedNothingSent') })
  }
  const scope = new URLSearchParams({ agentProfile: pin.profile || 'default' })
  if (pin.connectionId) scope.set('connection', pin.connectionId)
  const legacy = pin.profile ? `&profile=${encodeURIComponent(pin.profile)}` : ''
  if (section === 'plugins') {
    return host.navigate(hasAgentSettings()
      ? `/settings?panel=capabilities&tab=plugins&${scope}` : '/capabilities?tab=plugins&plugin=fish-audio')
  }
  const path = section === 'key' ? '/settings?tab=plugins&agent=fish-audio' : '/settings?tab=config:voice&full=1'
  host.navigate(hasAgentSettings() ? `${path}&${scope}` : path + (section === 'key' ? '&plugin=fish-audio' : '') + legacy)
}

export function useAccountText(normal: string, operator: string) {
  const t = usePluginI18n(PLUGIN_ID)
  const available = useValue($available)
  return t(available && available.account === false ? operator : normal)
}

export const LINKS = {
  keys: 'https://fish.audio/app/api-keys',
  discovery: 'https://fish.audio/discovery',
  account: 'https://fish.audio/app/developers/billing'
}

// Voice-language filter codes; each locale bundle names them under `languages`.
export const LANGUAGES = ['en', 'zh', 'ja', 'ko', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'ar', 'nl', 'pl'] as const
