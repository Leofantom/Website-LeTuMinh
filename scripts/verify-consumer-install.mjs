#!/usr/bin/env node
/**
 * Simulates "another project installs Mini CMS": packs every package, installs the
 * .tgz files into an empty temp project (outside this workspace) and imports them.
 * Run: pnpm verify:install
 */
import { execSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit', shell: true })

run('node scripts/pack-all.mjs', root)

const manifest = JSON.parse(readFileSync(join(root, 'release', 'manifest.json'), 'utf8'))
const consumer = mkdtempSync(join(tmpdir(), 'mini-cms-consumer-'))
const toSpec = (file) => `file:${relative(consumer, join(root, 'release', file)).replaceAll('\\', '/')}`

try {
  const deps = Object.fromEntries(manifest.map((p) => [p.name, toSpec(p.file)]))
  writeFileSync(join(consumer, 'package.json'), JSON.stringify({ name: 'consumer', private: true, dependencies: deps }, null, 2))
  writeFileSync(
    join(consumer, 'pnpm-workspace.yaml'),
    `overrides:\n${manifest.map((p) => `  '${p.name}': ${toSpec(p.file)}`).join('\n')}\n`,
  )
  run('pnpm install --ignore-scripts', consumer)

  const check = `
    const contracts = require('@mini-cms/contracts')
    const core = require('@mini-cms/core')
    const schema = require('@mini-cms/schema')
    if (typeof contracts.defineContentType !== 'function') throw new Error('contracts export missing')
    if (typeof core.CmsModule !== 'function') throw new Error('core export missing')
    if (typeof schema.compareCmsSchemas !== 'function') throw new Error('schema export missing')
    require.resolve('@mini-cms/schema/prisma/cms.prisma')
    require.resolve('@mini-cms/admin/style.css')
    import('@mini-cms/sdk').then((sdk) => {
      if (typeof sdk.createCmsClient !== 'function') throw new Error('sdk export missing')
      console.log('CONSUMER INSTALL OK: contracts, core, schema, sdk, admin')
    }).catch((e) => { console.error(e); process.exit(1) })
  `
  writeFileSync(join(consumer, 'check.cjs'), check)
  run('node check.cjs', consumer)
} finally {
  rmSync(consumer, { recursive: true, force: true })
}
