import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'

import { atom, createTestContext, host, resetHost, resetQueryCache } from './sdk-mock'
import { $available, $tab, type VoiceSetup } from '../api'
import { en } from '../locales/en'
import { VoicesPage } from '../page'
import plugin from '../plugin'

const id = '1'.repeat(32)
const setup: VoiceSetup = {
  tts: 'edge', stt: 'auto', mode: 'chained', voice: null, model: null, speed: 1,
  tts_managed: false, stt_managed: false, voice_managed: false, tts_explicit: true, fish_tts: false, fish_stt: false
}
const button = (name: string) => screen.getByRole('button', { name })
const click = (name: string) => fireEvent.click(button(name))
const tab = (name: string) => fireEvent.click(screen.getByRole('tab', { name }))
const flush = async () => { await act(async () => {}) }
const contexts: ReturnType<typeof createTestContext>[] = []

function activate(rest: (path: string, opts?: any) => Promise<any>) {
  const context = createTestContext({ rest })
  contexts.push(context)
  plugin.register(context.ctx as any)
  return context
}

async function mount(initial: Partial<VoiceSetup> = {}, account = true) {
  let state = { ...setup, ...initial }
  const writes: unknown[] = []
  const t = activate(async (path, opts) => {
    if (opts?.body) writes.push(opts.body)
    if (path === '/available') return { key: true, account, version: '1.17.2', setup: state }
    if (path === '/use') {
      state = { ...state, voice: id }
      return { ok: true, setup: state, provider: state.fish_tts ? null : state.tts }
    }
    if (path === '/settings' && opts?.body) {
      if (opts.body.expected_provider !== state[opts.body.select_provider as 'tts' | 'stt']) {
        return { ok: false, kind: 'provider_changed' }
      }
      const section = opts.body.select_provider
      state = { ...state, [section]: 'fish-audio', ['fish_' + section]: true }
      return { ok: true, setup: state }
    }
    if (path === '/settings') return { ok: true, ...state, managed: [], models: [], aliases: [] }
    if (path === '/voices/' + id) return { voice: { title: 'Clara' } }
    return { ok: true, items: [{ id, title: 'Clara' }], total: 1 }
  })
  const view = render(<VoicesPage />)
  await flush()
  return { t, view, writes, update: (patch: Partial<VoiceSetup>) => { state = { ...state, ...patch } } }
}

afterEach(() => {
  cleanup()
  contexts.splice(0).forEach(t => t.dispose())
  for (const key of ['focusedStoredSessionId', 'activeOverviewKey', 'gatewayProfile', 'gateway']) Reflect.deleteProperty(host.state, key)
  $available.set(null)
  $tab.set('library')
  resetHost()
  resetQueryCache()
  vi.restoreAllMocks()
})

it('switches speech directly in the Library after saving a voice and persists the change', async () => {
  const notify = vi.spyOn(host, 'notify')
  const { writes, view } = await mount()
  click(en.use)
  await flush()
  expect(button(en.savedForFish)).toBeTruthy()
  expect(screen.queryByText(en.inUse)).toBeNull()
  expect(notify).toHaveBeenCalledWith({ kind: 'success', message: en.savedVoice('Clara') + ' ' + en.switchSpeech('Edge') })
  tab(en.tabs.create)
  tab(en.tabs.library)
  expect(button(en.savedForFish)).toBeTruthy()
  click(en.selectSpeech)
  expect(screen.getByText(en.replaceSpeech('Edge', 'default'), { exact: false })).toBeTruthy()
  expect(screen.getByText(en.providerCost, { exact: false })).toBeTruthy()
  click(en.cancel)
  expect(writes).toEqual([{ voice: id }])
  click(en.selectSpeech)
  click(en.confirm)
  await flush()
  expect(writes).toEqual([{ voice: id }, { select_provider: 'tts', expected_provider: 'edge', confirm: true }])
  expect(screen.getByText(en.auto)).toBeTruthy()
  expect(screen.queryByText(en.selectSpeech)).toBeNull()
  expect(button(en.inUse)).toBeTruthy()
  view.unmount()
  render(<VoicesPage />)
  await flush()
  expect(button(en.inUse)).toBeTruthy()
})

it('offers a speech-only switch before a voice is saved and resets confirmation between lists', async () => {
  const { writes } = await mount()
  expect(screen.queryByText(en.selectDictation)).toBeNull()
  click(en.selectSpeech)
  tab(en.tabs.mine)
  await flush()
  expect(screen.queryByText(en.confirm)).toBeNull()
  expect(writes).toEqual([])
  click(en.selectSpeech)
  click(en.confirm)
  await flush()
  expect(writes).toEqual([{ select_provider: 'tts', expected_provider: 'edge', confirm: true }])
  expect(screen.queryByText(en.selectSpeech)).toBeNull()
  tab(en.tabs.library)
  expect(screen.queryByText(en.selectSpeech)).toBeNull()
  expect(button(en.use)).toBeTruthy()
})

it('shows a stale provider error inline and offers the updated choice', async () => {
  const { update } = await mount()
  click(en.selectSpeech)
  update({ tts: 'other' })
  click(en.confirm)
  await flush()
  expect(screen.getByRole('alert').textContent).toBe(en.providerChanged)
  click(en.selectSpeech)
  expect(screen.getByText(en.replaceSpeech('other', 'default'), { exact: false })).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})

it('explains that GPT-Live uses its own voice before confirming a Library switch', async () => {
  await mount({ mode: 'gpt-live' })
  click(en.selectSpeech)
  expect(screen.getByText(en.liveVoiceHint('GPT-Live'))).toBeTruthy()
})

it.each([['grok-live', 'Grok Voice'], ['gemini-live', 'Gemini Live'], ['elevenlabs-live', 'ElevenLabs Realtime'], ['new-live', 'new-live']])(
  'names %s as the conversation voice and says it is not Fish', async (mode, name) => {
    await mount({ mode })
    expect(screen.getByText(name)).toBeTruthy()
    click(en.voiceSettings)
    await flush()
    expect(screen.getByText(en.liveVoiceHint(name))).toBeTruthy()
  })

it.each([['auto', en.auto, true], ['chained', en.chained, false]])('explains an %s conversation only when it may use another voice', async (mode, name, hint) => {
  await mount({ mode, stt: 'fish-audio', fish_stt: true })
  expect(screen.getByText(name)).toBeTruthy()
  click(en.voiceSettings)
  await flush()
  expect(!!screen.queryByText(en.autoVoiceHint)).toBe(hint)
  expect(screen.queryByText(en.liveVoiceHint(mode))).toBeNull()
})

it('changes dictation independently and rejects a stale speech confirmation', async () => {
  const { writes, update } = await mount({ voice: id })
  click(en.voiceSettings)
  await flush()
  click(en.selectDictation)
  click(en.confirm)
  await flush()
  expect(writes).toEqual([{ select_provider: 'stt', expected_provider: 'auto', confirm: true }])
  expect(screen.getByText('Edge')).toBeTruthy()
  click(en.selectSpeech)
  update({ tts: 'other' })
  click(en.confirm)
  await flush()
  expect(screen.getByRole('alert').textContent).toBe(en.providerChanged)
  expect(screen.getByText('other')).toBeTruthy()
})

it('keeps operator controls locked, disabled dictation off, and GPT-Live distinct', async () => {
  await mount({ voice_managed: true, tts_managed: true, stt: 'disabled', mode: 'gpt-live' }, false)
  expect(button(en.use).hasAttribute('disabled')).toBe(true)
  expect(screen.queryByText(en.selectSpeech)).toBeNull()
  expect(screen.getByText(en.useProviderByOperator('Edge'))).toBeTruthy()
  click(en.voiceSettings)
  await flush()
  for (const name of [en.selectSpeech, en.selectDictation, en.enterKey]) expect(screen.queryByText(name)).toBeNull()
  expect(screen.getByText(en.liveVoiceHint('GPT-Live'))).toBeTruthy()
})

it.each(['404: missing', 'offline'])('offers setup and retries after %s without exposing account actions', async message => {
  const gateway = atom('closed')
  Object.assign(host.state, { gateway, focusedStoredSessionId: atom(null), activeOverviewKey: atom(null) })
  const navigate = vi.spyOn(host, 'navigate')
  let online = false
  const t = activate(async path => {
    expect(path).toBe('/available')
    if (!online) throw new Error(message)
    return { key: false, account: true }
  })
  render(<VoicesPage />)
  await flush()
  expect(t.live.has('palette-account')).toBe(false)
  expect(t.live.has('nav')).toBe(false)
  await act(async () => t.live.get('palette-setup').data.run())
  expect(navigate).toHaveBeenCalledWith('/fish-audio')
  expect(button(en.checkAgain)).toBeTruthy()
  if (message.startsWith('404')) {
    click(en.openPlugins)
    expect(navigate).toHaveBeenCalledWith('/settings?panel=capabilities&tab=plugins&agentProfile=default&connection=conn-1')
  }
  online = true
  await act(async () => gateway.set('open'))
  expect(t.live.has('palette-account')).toBe(false)
  expect(screen.getByText(en.onboardAgentKey)).toBeTruthy()
  click(en.enterKey)
  expect(navigate).toHaveBeenCalledWith('/settings?tab=plugins&agent=fish-audio&agentProfile=default&connection=conn-1')
})

it('keeps the old settings route on shells with focus stores but no overview pane', async () => {
  Object.assign(host.state, { focusedStoredSessionId: atom(null) })
  const navigate = vi.spyOn(host, 'navigate')
  activate(async () => ({ key: false }))
  render(<VoicesPage />)
  await flush()
  click(en.enterKey)
  expect(navigate).toHaveBeenCalledWith('/settings?tab=plugins&agent=fish-audio&plugin=fish-audio&profile=default')
})

it('drops an unconfirmed change when leaving Voice settings', async () => {
  const { writes } = await mount()
  click(en.voiceSettings)
  await flush()
  click(en.selectSpeech)
  tab(en.tabs.library)
  click(en.voiceSettings)
  await flush()
  expect(screen.queryByText(en.confirm)).toBeNull()
  expect(writes).toEqual([])
})

it('blocks an ambiguous v1 split view before it can read another machine, then recovers when aligned', async () => {
  Object.assign(host.state, { focusedStoredSessionId: atom('session-1') })
  host.state.focusedSessionOwner.set({ profile: 'default', connectionId: 'remote' })
  const rest = vi.fn(async () => ({ key: false }))
  activate(rest)
  render(<VoicesPage />)
  await flush()
  expect(screen.getByText(en.switchAgent)).toBeTruthy()
  expect(rest).not.toHaveBeenCalled()
  await act(async () => host.state.connectionId.set('remote'))
  expect(button(en.enterKey)).toBeTruthy()
})

it('keeps Voices usable when Hermes cannot name the owner of a local chat', async () => {
  Object.assign(host.state, { focusedStoredSessionId: atom('session-1') })
  host.state.profile.set('work')
  host.state.focusedSessionOwner.set(null)
  const t = activate(async () => ({ key: false, account: true }))
  render(<VoicesPage />)
  await flush()
  expect(screen.queryByText(en.switchAgent)).toBeNull()
  expect(button(en.enterKey)).toBeTruthy()
  expect(t.live.has('nav')).toBe(true)
})

it('without an owner, blocks a host whose requests would reach another agent, then recovers', async () => {
  const gatewayProfile = atom('default')
  Object.assign(host.state, { focusedStoredSessionId: atom('session-1'), gatewayProfile })
  host.state.profile.set('work')
  host.state.focusedSessionOwner.set(null)
  const rest = vi.fn(async () => ({ key: false }))
  activate(rest)
  render(<VoicesPage />)
  await flush()
  expect(screen.getByText(en.switchAgent)).toBeTruthy()
  expect(rest).not.toHaveBeenCalled()
  await act(async () => gatewayProfile.set('work'))
  expect(rest).toHaveBeenCalled()
  expect(button(en.enterKey)).toBeTruthy()
})

it('follows the focused REST owner on newer hosts and clears confirmation across same-name profiles', async () => {
  Object.assign(host.state, { focusedStoredSessionId: atom('s'), gatewayProfile: atom('default'), activeOverviewKey: atom(null) })
  const { writes } = await mount()
  const navigate = vi.spyOn(host, 'navigate')
  click(en.voiceSettings)
  await flush()
  click(en.selectSpeech)
  await act(async () => host.state.focusedSessionOwner.set({ profile: 'default', connectionId: 'studio & work' }))
  expect(screen.queryByText(en.confirm)).toBeNull()
  click(en.hermesVoice)
  expect(navigate).toHaveBeenCalledWith('/settings?tab=config:voice&full=1&agentProfile=default&connection=studio+%26+work')
  expect(writes).toEqual([])
})
