// Boot the real Desktop loader and route tile with a synthetic gateway and no audio hardware.
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { RootTooltipProvider } from '@/components/ui/tooltip'
import { ThemeProvider } from '@/themes/context'
import { I18nProvider } from '@/i18n'
import { loadRuntimePlugin } from '@/contrib/runtime-loader'
import { installShellAttribute } from '@/store/shell-variant'
import { $activeGatewayProfile } from '@/store/profile'
import { queryClient } from '@/lib/query-client'
import { RouteTilePane } from '@/app/chat/route-tile'

installShellAttribute()
const params = new URLSearchParams(location.search)
if (params.has('locale')) $activeGatewayProfile.set('studio-'.repeat(8) + 'narrator')
const setup = { voice: null, model: null, speed: 1, tts: 'edge', fish_tts: false, tts_explicit: !params.has('keyless'),
  tts_managed: false, stt: 'auto', fish_stt: false, stt_managed: false, mode: 'chained' }
let keyed = !params.has('keyless')
window.connectFish = () => {
  keyed = true
  location.hash = '#/fish-audio'
}
const items = ['Clara', 'Milo', 'Nora', 'Owen', 'Harper', 'Madison'].map((title, index) => ({
  id: String(index + 1).padStart(32, '0'), title: index === 5 ? title.repeat(20) : title, languages: ['en'], author: 'Studio',
  task_count: (index + 1) * 2240, description: 'Natural and warm, with a conversational pace.'
}))

window.plays = []
window.Audio = class {
  constructor(url) { this.url = url }
  async play() { window.plays.push(await (await fetch(this.url)).text()) }
  pause() {}
}

let releaseFirst
window.hermesDesktop = {
  async api({ path, body }) {
    const route = path.split('?')[0].replace('/api/plugins/fish-audio', '')
    switch (route) {
      case '/available':
        if (params.has('missing')) throw new Error('404: Not Found')
        return { key: keyed, activation: true, version: '1.17.2', account: !params.has('managed'), setup: { ...setup } }
      case '/activate':
        if (!keyed || body.speech !== 'default' || body.expected_tts !== 'edge' || body.dictation !== false) throw Error('Unexpected activation')
        setup.tts = 'fish-audio'
        setup.fish_tts = true
        return { ok: true, setup: { ...setup }, account: { ok: true, credit: '5.00', low: false } }
      case '/account': return { ok: true, credit: '5.00', low: false, links: {} }
      case '/voices': return { ok: true, items, total: items.length }
      case '/preview':
        if (body.voice === items[0].id) await new Promise(resolve => { releaseFirst = resolve })
        return { ok: true, audio: btoa(body.voice), mime: 'audio/wav' }
      case '/use':
        setup.voice = body.voice
        return { ok: true, setup: { ...setup }, provider: setup.tts }
      case '/settings':
        if (body?.select_provider === 'tts' && body.expected_provider === 'edge' && body.confirm === true) {
          setup.tts = 'fish-audio'
          setup.fish_tts = true
          return { ok: true, setup: { ...setup } }
        }
        return { ok: true, ...setup, aliases: [], models: [], managed: [] }
      case '/design':
        return { ok: true, candidates: ['a', 'b'].map(design_token => ({ design_token, audio: 'QQ==', mime: 'audio/wav' })) }
      default: return { ok: true, voice: items.find(v => route.endsWith(v.id)) }
    }
  }
}
window.releaseFirst = () => releaseFirst()
await loadRuntimePlugin(await (await fetch('/plugin.js')).text(), 'fish-audio/plugin.js', { packageName: 'fish-audio' })
createRoot(document.getElementById('root')).render(
  <MemoryRouter>
    <I18nProvider initialLocale={params.get('locale') || 'en'} configClient={null}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider><RootTooltipProvider><RouteTilePane path="/fish-audio" /></RootTooltipProvider></ThemeProvider>
      </QueryClientProvider>
    </I18nProvider>
  </MemoryRouter>
)
