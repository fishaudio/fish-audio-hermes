// Fail if devtools/src/desktop imports a name from '@hermes/plugin-sdk' that a pinned Hermes Desktop SDK does not export.
// A missing named export is an ESM link error that would stop the whole plugin from loading on that build.
// Usage: node devtools/scripts/check-sdk-exports.mjs <path/to/apps/desktop/src/sdk/index.ts> [...more]
import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const sdkFiles = process.argv.slice(2)
if (!sdkFiles.length) {
  console.error('usage: check-sdk-exports.mjs <sdk/index.ts> [...]')
  process.exit(2)
}

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name)
    if (name === '__tests__') return []
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(name) ? [p] : []
  })
}

const NAMESPACE_RE = /(?:import|export)\s*\*\s*(?:as\s+[\w$]+\s*)?from\s*['"]@hermes\/plugin-sdk['"]/
const DEFAULT_RE = /import\s+(?!type\b)[\w$]+\s*(?:,\s*\{[^}]*\}\s*)?from\s*['"]@hermes\/plugin-sdk['"]/
const used = new Set()
for (const file of walk(fileURLToPath(new URL('../src/desktop', import.meta.url)))) {
  const src = readFileSync(file, 'utf8')
  // Only named imports/re-exports can be checked name by name; refuse default and namespace forms.
  if (NAMESPACE_RE.test(src) || DEFAULT_RE.test(src)) {
    console.error(`${file}: default or namespace import/re-export of @hermes/plugin-sdk cannot be checked; use named imports`)
    process.exit(1)
  }
  for (const m of src.matchAll(/(?:import|export)\s*\{([^}]*)\}\s*from\s*['"]@hermes\/plugin-sdk['"]/g)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim()
      if (name && !part.trim().startsWith('type ')) used.add(name)
    }
  }
}

// Link the SDK in memory so local export * chains, aliases, cycles and erased TypeScript
// types follow the same rules as the plugin build. CI checks out only sdk/ and contrib/.
async function exportedNames(file) {
  const entry = realpathSync(file)
  const root = dirname(entry) + sep
  const { metafile } = await build({
    entryPoints: [entry], bundle: true, format: 'esm', metafile: true, write: false,
    packages: 'external', tsconfigRaw: '{}', // Don't resolve Hermes's @/ aliases into the app.
    plugins: [{
      name: 'sdk-only',
      setup(builder) {
        builder.onResolve({ filter: /^\.\.?\// }, ({ path, resolveDir }) => {
          if (!resolve(resolveDir, path).startsWith(root)) return { external: true }
        })
      }
    }]
  })
  return new Set(Object.values(metafile.outputs)[0].exports)
}

let failed = false
for (const file of sdkFiles) {
  const exported = await exportedNames(file)
  const missing = [...used].filter(name => !exported.has(name))
  if (missing.length) {
    failed = true
    console.error(`${file}: missing ${missing.join(', ')}`)
  } else {
    console.log(`${file}: all ${used.size} imported names exported`)
  }
}
process.exit(failed ? 1 : 0)
