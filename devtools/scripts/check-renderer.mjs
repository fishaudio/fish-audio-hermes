// Offline smoke test. Supply a v1 apps/desktop tree, optionally followed by a separate build
// of the same shell providing dist and node_modules. Uses the host's own Playwright.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const [source, built = source] = process.argv.slice(2)
if (!source) throw Error('Usage: node scripts/check-renderer.mjs <apps/desktop> [<built apps/desktop>]')
const app = resolve(source)
const modules = resolve(built, 'node_modules')
const { chromium } = createRequire(resolve(built, 'package.json'))('@playwright/test')
const assets = resolve(built, 'dist/assets')
const files = readdirSync(assets)
const styles = files.filter(f => /^(main|sdk|page-header|settings-card)-.*\.css$/.test(f))
assert(styles.some(f => f.startsWith('main-')), 'Build Desktop CSS first')
const fixture = await build({
  entryPoints: [fileURLToPath(new URL('fixtures/desktop-v1.tsx', import.meta.url))],
  bundle: true, minify: true, format: 'esm', target: 'chrome136', jsx: 'automatic', write: false, outfile: 'fixture.js',
  nodePaths: [modules], banner: { js: 'import.meta.glob=()=>({})' },
  alias: {
    '@/debug/dev-only': join(app, 'src/debug/dev-only.noop.ts'), '@': join(app, 'src'),
    '@hermes/plugin-sdk': join(app, 'src/sdk/index.ts'), '@hermes/shared': resolve(app, '../shared/src'),
    '@hermes/shared/billing': resolve(app, '../shared/src/billing-types.ts'),
    '@hermes/shared/color': resolve(app, '../shared/src/color.ts'),
    'driver.js/dist/driver.js.iife.js': join(modules, 'driver.js/dist/driver.js.iife.js'),
    react: join(modules, 'react'), 'react-dom': join(modules, 'react-dom')
  },
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': JSON.stringify({ DEV: false, PROD: true, BASE_URL: './' }) },
  loader: Object.fromEntries(['.avif', '.svg', '.woff', '.woff2', '.ttf', '.png', '.webp', '.mp3', '.css'].map(ext =>
    [ext, ext === '.css' ? 'empty' : 'dataurl'])),
  plugins: [{ name: 'raw', setup(b) {
    b.onLoad({ filter: /.*/ }, args => args.suffix === '?raw' ? { contents: readFileSync(args.path, 'utf8'), loader: 'text' } : undefined)
  } }]
})
const html = `<!doctype html><html data-shell="portal"><head><meta charset="utf-8">
  ${styles.map(name => `<link rel="stylesheet" href="/assets/${name}">`).join('')}
  </head><body><div id="root" data-zone-page="" data-tree-group="" style="height:100vh;overflow:hidden"></div>
  <script type="module" src="/fixture.js"></script></body></html>`
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' })
try {
  const page = await browser.newPage({ serviceWorkers: 'block' })
  page.setDefaultTimeout(8000)
  const script = fixture.outputFiles[0].text
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    const path = url.pathname
    if (url.origin !== 'https://fixture.test') return route.abort()
    if (path === '/') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
    if (path === '/fixture.js') return route.fulfill({ contentType: 'text/javascript', body: script })
    if (path === '/plugin.js') return route.fulfill({ contentType: 'text/javascript',
      path: fileURLToPath(new URL('../../desktop/plugin.js', import.meta.url)) })
    if (path.startsWith('/assets/') && files.includes(path.slice(8))) return route.fulfill({ path: join(assets, path.slice(8)) })
    return route.abort()
  })
  const open = async options => {
    console.log('Checking', options || 'voice workflow')
    await page.goto('https://fixture.test/?' + options, { timeout: 30000 })
  }
  const pane = page.locator('[data-fish-voices]')
  const button = name => pane.getByRole('button', { name, exact: true })
  const click = name => button(name).first().click()
  async function checkFit(name) {
    for (const width of [352, 360, 480, 640, 1060]) {
      await page.setViewportSize({ width, height: 800 })
      const clipped = await pane.evaluate(root => {
        const box = root.getBoundingClientRect()
        return [root.lastElementChild, ...root.querySelectorAll('button, input, textarea')].filter(el => {
          const rect = el.getBoundingClientRect()
          return rect.width && (rect.left < box.left - 1 || rect.right > box.right + 1 ||
            (!el.matches('input, textarea') && el.scrollWidth > el.clientWidth + 1))
        }).map(el => el.innerText.slice(0, 80))
      })
      assert.deepEqual(clipped, [], name + ' clipped at ' + width + 'px: ' + clipped.join(', '))
    }
  }
  await open('missing')
  await button('Open Plugins').waitFor()
  await open('keyless')
  await button('Enter API key').waitFor()
  assert.equal(await pane.getByRole('checkbox', { name: 'Use Fish for speech' }).isChecked(), true)
  assert.equal(await pane.getByRole('checkbox', { name: 'Use Fish for dictation' }).isChecked(), false)
  await checkFit('Onboarding')
  await page.evaluate(() => window.connectFish())
  const summary = pane.getByRole('region', { name: 'Voice settings' })
  await summary.getByText('Fish Audio', { exact: true }).waitFor()
  await summary.getByText('Automatic', { exact: true }).waitFor()
  assert.equal(await button('Use Fish for speech').count(), 0)
  await open('')
  await page.setViewportSize({ width: 352, height: 800 })
  await button('Voice settings').focus()
  await page.keyboard.press('Tab')
  assert.equal(await button('Library').evaluate(el => el === document.activeElement), true)
  await button('Preview Clara').press('Enter')
  await click('Preview Milo')
  await page.waitForFunction(() => window.plays.length > 0)
  await page.evaluate(() => window.releaseFirst())
  await button('Replay Clara from cache').waitFor()
  assert.deepEqual(await page.evaluate(() => window.plays), ['2'.padStart(32, '0')])
  await click('Use')
  await button('Saved for Fish').waitFor()
  assert.equal(await button('In use').count(), 0)
  await checkFit('Library')
  // Leaving the preview text must not move the list: a click that blurs the field would miss its button.
  const field = pane.getByRole('textbox', { name: 'Preview text' })
  await field.fill('A passage')
  const top = () => button('Use').first().evaluate(el => el.getBoundingClientRect().top)
  const focused = await top()
  await field.blur()
  assert.equal(await top(), focused, 'The voice list moves when the preview text loses focus')
  await field.fill('')
  await click('Use Fish for speech')
  await checkFit('Library confirmation')
  await click('Cancel')
  await button('Saved for Fish').waitFor()
  await page.setViewportSize({ width: 360, height: 800 })
  await button('Create').press('Enter')
  await pane.getByRole('textbox', { name: 'Design a voice' }).fill('Warm')
  await click('Design voices')
  await button('Candidate 2').waitFor()
  await click('Library')
  await click('Create')
  await button('Candidate 2').waitFor()
  await checkFit('Create')
  await click('Voice settings')
  await click('Use Fish for speech')
  await checkFit('Settings')
  await click('Cancel')
  await click('Library')
  await click('Use Fish for speech')
  await click('Confirm')
  await button('Use Fish for speech').waitFor({ state: 'hidden' })
  await button('In use').waitFor()
  for (const locale of ['en', 'de', 'ar']) {
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme })
      await open('locale=' + locale)
      await pane.locator('[data-fish-voice]').first().waitFor()
      assert.equal(await page.locator('html').getAttribute('data-hermes-mode'), colorScheme)
      await checkFit(locale + ' ' + colorScheme)
    }
  }
  assert.deepEqual(errors, [])
  console.log('Desktop renderer passed setup, selection, preview order, design retention and pane widths.')
} finally {
  await browser.close()
}
