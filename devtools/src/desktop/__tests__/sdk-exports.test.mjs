// @vitest-environment node
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as sdk from './sdk-mock'

const checker = fileURLToPath(new URL('../../../scripts/check-sdk-exports.mjs', import.meta.url))

it('checks the runtime exports of local SDK barrels, including cycles, without needing the rest of Desktop', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fish-sdk-'))
  try {
    const index = join(dir, 'index.ts')
    const names = Object.keys(sdk).filter(name => name !== 'STATUSBAR_AREAS')
    writeFileSync(index, `
      export { ${names.join(', ')} } from '@/components'
      export { Other } from '../outside-sdk'
      export * from './areas'
    `)
    writeFileSync(join(dir, 'areas.ts'), "export * from './values'\nexport * from './index'")
    const check = source => {
      writeFileSync(join(dir, 'values.ts'), source)
      return spawnSync(process.execPath, [checker, index], { encoding: 'utf8' })
    }
    const pass = check('const slots = {} as const; export { slots as STATUSBAR_AREAS }')
    expect(pass.status, pass.stderr).toBe(0)
    for (const source of ['export type STATUSBAR_AREAS = string', 'export const REMOVED = 1']) {
      const fail = check(source)
      expect(fail.status).toBe(1)
      expect(fail.stderr).toContain('missing STATUSBAR_AREAS')
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
