import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'

import { atom, createTestContext, host, resetHost, resetQueryCache } from './sdk-mock'
import { $available, $tab, type VoiceSetup } from '../api'
import { en } from '../locales/en'
import { VoicesPage } from '../page'
import plugin from '../plugin'

const initial: VoiceSetup = {
  tts: 'edge', stt: 'auto', tts_explicit: false, mode: 'chained', voice: null, model: null, speed: 1,
  tts_managed: false, stt_managed: false, voice_managed: false, fish_tts: false, fish_stt: false
}
const checkbox = (name: string) => screen.getByRole('checkbox', { name }) as HTMLInputElement
const expected = { speech: 'default', dictation: false, expected_tts: 'edge', expected_stt: 'auto' }
let dispose: () => void

async function start(options: { setup?: Partial<VoiceSetup>; keyed?: boolean; account?: boolean; legacy?: boolean; fail?: boolean } = {}) {
  let keyed = options.keyed ?? false
  let activation = !options.legacy
  let invalid = options.fail
  let setup = { ...initial, ...options.setup }
  const gateway = atom('open')
  Object.assign(host.state, { gateway })
  const notify = vi.spyOn(host, 'notify')
  const posts: unknown[] = []
  const reads: string[] = []
  const t = createTestContext({ rest: async (path, opts) => {
    if (path === '/available') return { key: keyed, account: options.account ?? true, setup, activation }
    if (!opts?.body) reads.push(path)
    if (opts?.body) posts.push({ path, body: opts.body })
    if (path === '/activate') {
      if (invalid) return { ok: false, kind: 'credential', message: 'Invalid key' }
      if (opts.body.speech !== 'keep') setup = { ...setup, tts: 'fish-audio', fish_tts: true }
      if (opts.body.dictation) setup = { ...setup, stt: 'fish-audio', fish_stt: true }
      return { ok: true, setup, account: { ok: true, credit: '5.00' } }
    }
    return { ok: true, items: [], total: 0 }
  } })
  let change: (() => void) | undefined
  const ctx = Object.assign(t.ctx, { onEvent: (type: string, handler: () => void) => {
    expect(type).toBe('plugin.fish-audio.settings.changed')
    change = handler
    return () => { change = undefined }
  } })
  plugin.register(ctx as any)
  dispose = t.dispose
  const view = render(<VoicesPage />)
  await act(async () => {})
  return {
    view, posts, reads, notify,
    setScope: (ok: boolean) => act(async () => { activation = ok; t.tickIntervals() }),
    correct: () => act(async () => { invalid = false; change?.() }),
    save: async (value = true) => act(async () => { keyed = value; change?.() }),
    reconnect: async () => act(async () => { gateway.set('closed'); keyed = true; gateway.set('open') }),
    tick: async () => act(async () => { keyed = true; t.tickIntervals() }),
    switchAgent: async () => act(async () => { keyed = true; host.state.connectionId.set('remote') })
  }
}

afterEach(() => {
  cleanup()
  dispose()
  Reflect.deleteProperty(host.state, 'gateway')
  $available.set(null)
  $tab.set('library')
  resetHost()
  resetQueryCache()
  vi.restoreAllMocks()
})

it('uses speech on the first key save only, even when the key form unmounts Voices', async () => {
  const t = await start()
  expect(checkbox(en.selectSpeech).checked).toBe(true)
  expect(checkbox(en.selectDictation).checked).toBe(false)
  expect(screen.getByText(en.providerCost)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: en.enterKey }))
  t.view.unmount()
  await t.save(false)
  expect(t.posts).toEqual([])
  await t.save()
  await t.reconnect()
  await t.tick()
  expect(t.posts).toEqual([{ path: '/activate', body: expected }])
  expect(t.reads).not.toContain('/account')
  expect(t.notify).toHaveBeenCalledWith({ kind: 'success', message: en.speechEnabled })
  render(<VoicesPage />)
  await act(async () => {})
  expect(screen.queryByText(en.selectSpeech)).toBeNull()
  expect(screen.getByText(en.auto)).toBeTruthy()
})

it('honors speech opt-out after a gateway restart', async () => {
  const t = await start()
  fireEvent.click(checkbox(en.selectSpeech))
  await t.reconnect()
  expect(t.posts).toEqual([])
  expect(screen.getByRole('button', { name: en.selectSpeech })).toBeTruthy()
})

it('does not reselect speech when a secret scope lookup fails and then recovers', async () => {
  const t = await start()
  fireEvent.click(checkbox(en.selectSpeech))
  await t.setScope(false)
  expect(screen.queryByRole('checkbox')).toBeNull()
  await t.setScope(true)
  expect(checkbox(en.selectSpeech).checked).toBe(false)
  await t.save()
  expect(t.posts).toEqual([])
})

it('detects a key saved in native API Keys without a plugin event', async () => {
  const t = await start()
  await t.tick()
  expect(t.posts).toEqual([{ path: '/activate', body: expected }])
})

it('keeps an explicit Edge selection until the user chooses to replace it and opts into dictation', async () => {
  const t = await start({ setup: { tts_explicit: true, stt: 'local' } })
  expect(checkbox(en.selectSpeech).checked).toBe(false)
  expect(screen.getByText(en.replacesProvider('Edge'), { exact: false })).toBeTruthy()
  fireEvent.click(checkbox(en.selectSpeech))
  fireEvent.click(checkbox(en.selectDictation))
  await t.save(false)
  await t.reconnect()
  expect(t.posts).toEqual([{ path: '/activate', body: { ...expected, speech: 'replace', expected_stt: 'local', dictation: true } }])
})

it('can activate only dictation, keeping an existing speech provider', async () => {
  const t = await start({ setup: { tts: 'openai', tts_explicit: true } })
  fireEvent.click(checkbox(en.selectDictation))
  await t.save()
  expect(t.posts).toEqual([{ path: '/activate', body: { ...expected, speech: 'keep', expected_tts: 'openai', dictation: true } }])
})

it.each([
  { keyed: true }, { legacy: true }, { account: false }, { setup: { tts_managed: true, stt: 'disabled' } },
  { setup: { tts: 'fish-audio', fish_tts: true, stt_managed: true } }
])('does not arm activation on an ineligible profile %j', async options => {
  const t = await start(options)
  expect(screen.queryByRole('checkbox')).toBeNull()
  await t.save()
  expect(t.posts).toEqual([])
})

it('does not reselect speech on key rotation', async () => {
  const t = await start({ keyed: true })
  await t.save(false)
  expect(checkbox(en.selectSpeech).checked).toBe(false)
  await t.save()
  expect(t.posts).toEqual([])
})

it('leaves an explicit Edge provider unchanged by default', async () => {
  const t = await start({ setup: { tts_explicit: true } })
  await t.save()
  expect(t.posts).toEqual([])
})

it('drops selections on a connection change even for same-name profiles', async () => {
  const t = await start()
  fireEvent.click(checkbox(en.selectDictation))
  await t.switchAgent()
  await t.save()
  expect(t.posts).toEqual([])
})

it('keeps manual activation available after verification fails without retrying on every probe', async () => {
  const t = await start({ fail: true })
  await t.save()
  await t.tick()
  expect(t.posts).toHaveLength(1)
  expect(t.notify).toHaveBeenCalledWith({ kind: 'error', message: 'Invalid key' })
  expect(screen.getByRole('button', { name: en.selectSpeech })).toBeTruthy()
  await t.correct()
  expect(t.posts).toHaveLength(2)
  expect(screen.queryByText(en.selectSpeech)).toBeNull()
})
