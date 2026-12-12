import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'

import { createTestContext, host, resetHost, resetQueryCache, tEn } from './sdk-mock'
import { $available, $tab, bindContext, endAgentOperations, type VoiceSetup } from '../api'
import * as audio from '../audio'
import { en } from '../locales/en'
import { previewVoice, VoicesPage } from '../page'

const pin = { connectionId: 'conn-1', profile: 'default' }
const available = { key: true, version: '1.17.2', account: true }
const sample = { audio: 'SUQz', mime: 'audio/mpeg' }
const candidates = ['a', 'b'].map((id, index) => ({ ...sample, design_token: id.repeat(32), index }))
const empty = { ok: true, items: [], total: 0 }

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}

function bind(rest: (path: string, opts?: any) => Promise<any>) {
  const t = createTestContext({ rest })
  bindContext(t.ctx as any)
  return t
}

beforeEach(() => $available.set(available))
afterEach(() => {
  cleanup()
  audio.releasePlayback()
  resetQueryCache()
  resetHost()
  $tab.set('library')
  $available.set(null)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('one player for all samples', () => {
  it.each(['first', 'last'])('plays only the latest choice when the first request resolves %s', async order => {
    const a = deferred<typeof sample>(), b = deferred<typeof sample>()
    const rest = vi.fn((_path, opts) => opts.body.voice.startsWith('a') ? a.promise : b.promise)
    bind(rest)
    const play = vi.spyOn(audio, 'play').mockImplementation(() => undefined)
    const first = previewVoice(pin, 'a-' + order)
    const second = previewVoice(pin, 'b-' + order)
    if (order === 'first') {
      a.resolve(sample)
      await first
    }
    b.resolve(sample)
    await second
    a.resolve(sample)
    await first
    expect(play.mock.calls.map(([key]) => key)).toEqual(['preview:conn-1::default:b-' + order])
    await previewVoice(pin, 'a-' + order)
    expect(play).toHaveBeenCalledTimes(2)
    expect(rest).toHaveBeenCalledTimes(2)
  })

  it('honors a return to the first voice while both requests are still pending', async () => {
    const answer = deferred<typeof sample>()
    const rest = vi.fn(() => answer.promise)
    bind(rest)
    const play = vi.spyOn(audio, 'play').mockImplementation(() => undefined)
    const requests = ['again-a', 'again-b', 'again-a'].map(id => previewVoice(pin, id))
    answer.resolve(sample)
    await Promise.all(requests)
    expect(rest).toHaveBeenCalledTimes(2)
    expect(play.mock.calls.map(([key]) => key)).toEqual(['preview:conn-1::default:again-a'])
  })

  it.each(['cache', 'stop', 'tab', 'owner'])('keeps a pending preview silent after %s', async action => {
    const answer = deferred<typeof sample>()
    bind(async path => path === '/preview' ? answer.promise : empty)
    const play = vi.spyOn(audio, 'play').mockImplementation(() => undefined)
    if (action === 'tab') render(<VoicesPage />)
    const pending = previewVoice(pin, 'pending-' + action)
    if (action === 'stop') audio.stop()
    if (action === 'tab') fireEvent.click(screen.getByRole('tab', { name: en.tabs.create }))
    if (action === 'owner') endAgentOperations()
    if (action === 'cache') {
      audio.rememberPreview('preview:conn-1::default:cached', sample)
      await previewVoice(pin, 'cached')
    }
    await act(async () => {
      answer.resolve(sample)
      await pending
    })
    expect(play.mock.calls.map(([key]) => key)).toEqual(action === 'cache' ? ['preview:conn-1::default:cached'] : [])
    expect(!!audio.cachedPreview('preview:conn-1::default:pending-' + action)).toBe(action !== 'owner')
  })

  it('caches a separate preview for each configured model and speed', async () => {
    const rest = vi.fn(async () => sample)
    bind(rest)
    vi.spyOn(audio, 'play').mockImplementation(() => undefined)
    const setup: VoiceSetup = {
      tts: 'fish-audio', stt: 'auto', mode: 'chained', voice: null, model: null, speed: 1, fish_tts: true,
      fish_stt: false, tts_managed: false, stt_managed: false, voice_managed: false, tts_explicit: true
    }
    for (const state of [setup, { ...setup, model: 's3-pro' }, { ...setup, speed: 1.5 }, setup]) {
      $available.set({ ...available, setup: state })
      await previewVoice(pin, 'settings')
    }
    expect(rest).toHaveBeenCalledTimes(3)
  })

  it('reports a failed start, retries the cached sample, and ignores errors from a replaced player', async () => {
    const rest = vi.fn(async () => sample)
    bind(rest)
    const notify = vi.spyOn(host, 'notify')
    const play = vi.fn().mockRejectedValueOnce(new Error('blocked')).mockResolvedValue(undefined)
    const players: { onerror?: () => void }[] = []
    vi.stubGlobal('Audio', class {
      play = play
      pause() {}
      onerror?: () => void
      constructor() { players.push(this) }
    })
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:sample', revokeObjectURL: vi.fn() })
    await previewVoice(pin, 'retry')
    expect(notify).toHaveBeenCalledWith({ kind: 'error', message: tEn('playbackFailed') })
    expect(audio.$playing.get()).toBeNull()
    await previewVoice(pin, 'retry')
    players[0].onerror?.()
    expect(audio.$playing.get()).toBe('preview:conn-1::default:retry')
    expect(notify).toHaveBeenCalledTimes(1)
    expect(rest).toHaveBeenCalledTimes(1)
    expect(play).toHaveBeenCalledTimes(2)
  })
})

describe('designs survive switching tabs on the same agent', () => {
  const visit = (name: string) => fireEvent.click(screen.getByRole('tab', { name }))
  const design = () => {
    $tab.set('create')
    render(<VoicesPage />)
    fireEvent.change(screen.getByLabelText(en.designTitle), { target: { value: 'Warm narrator' } })
    fireEvent.click(screen.getByRole('button', { name: en.design }))
  }

  it('keeps pending requests, completed samples, names and saves, then clears them on A → B → A', async () => {
    const result = deferred<unknown>(), save = deferred<unknown>()
    const rest = vi.fn(async (path: string) => path === '/design' ? result.promise : path === '/design/save' ? save.promise : empty)
    const t = bind(rest)
    design()
    visit(en.tabs.library)
    expect(screen.queryByLabelText(en.designTitle)).toBeNull()
    visit(en.tabs.create)
    expect((screen.getByRole('button', { name: en.designing }) as HTMLButtonElement).disabled).toBe(true)
    visit(en.tabs.library)
    await act(async () => result.resolve({ candidates }))
    visit(en.tabs.create)
    fireEvent.change(screen.getByLabelText(en.saveAsN(1)), { target: { value: 'Clara' } })
    visit(en.tabs.library)
    visit(en.tabs.create)
    expect(screen.getByDisplayValue('Clara')).toBeTruthy()
    expect(screen.getByText(en.candidate(2))).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: en.save })[0])
    visit(en.tabs.library)
    visit(en.tabs.create)
    fireEvent.click(screen.getAllByRole('button', { name: en.save })[0])
    await act(async () => save.resolve({ voice: { id: 'new', title: 'Clara' } }))
    visit(en.tabs.library)
    visit(en.tabs.create)
    expect(screen.getByText(en.saved('Clara'))).toBeTruthy()
    expect(rest.mock.calls.map(([path]) => path).filter(path => path.startsWith('/design'))).toEqual(['/design', '/design/save'])
    expect(t.stored.size).toBe(0)
    act(() => host.state.connectionId.set('conn-2'))
    act(() => host.state.connectionId.set('conn-1'))
    expect(screen.queryByText(en.candidate(2))).toBeNull()
    expect(screen.queryByText(en.saved('Clara'))).toBeNull()
  })

  it('discards expired results without submitting again', async () => {
    vi.useFakeTimers()
    const rest = vi.fn(async () => ({ candidates }))
    bind(rest)
    design()
    await act(async () => {})
    expect(screen.getByText(en.candidate(1))).toBeTruthy()
    act(() => vi.advanceTimersByTime(60 * 60_000))
    expect(screen.queryByText(en.candidate(1))).toBeNull()
    expect(screen.getByText(tEn('designExpired'))).toBeTruthy()
    expect(screen.getByDisplayValue('Warm narrator')).toBeTruthy()
    expect(rest).toHaveBeenCalledTimes(1)
  })

  it('rejects a late design reply after switching away and back to the same profile', async () => {
    const result = deferred<unknown>()
    bind(() => result.promise)
    design()
    act(() => {
      endAgentOperations()
      host.state.profile.set('other')
      endAgentOperations()
      host.state.profile.set('default')
      $available.set({ ...available })
    })
    await act(async () => result.resolve({ candidates }))
    expect(screen.queryByText(en.candidate(1))).toBeNull()
    expect(screen.queryByDisplayValue('Warm narrator')).toBeNull()
  })

  it('allows saving the other candidate if the gateway rejected one expired receipt early', async () => {
    bind(async path => path === '/design' ? { candidates } : { ok: false, kind: 'invalid', message: 'Unknown or expired design token; design again.' })
    design()
    await act(async () => {})
    fireEvent.change(screen.getByLabelText(en.saveAsN(1)), { target: { value: 'Clara' } })
    await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: en.save })[0]) })
    expect(screen.getByText(tEn('designExpired'))).toBeTruthy()
    expect(screen.getAllByRole('button', { name: en.save })).toHaveLength(1)
    expect(screen.getByText(en.candidate(2))).toBeTruthy()
    expect(screen.queryByDisplayValue('Clara')).toBeNull()
  })
})
