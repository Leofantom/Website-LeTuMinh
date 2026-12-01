#!/usr/bin/env node
/**
 * Builds and packs every @mini-cms package into ./release/*.tgz so another project can
 * install them without an npm registry. `pnpm pack` rewrites `workspace:*` into real versions.
 * Run: pnpm pack:all
 */
import { execSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const releaseDir = join(root, 'release')
const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit', shell: true })

run('pnpm build', root)
rmSync(releaseDir, { recursive: true, force: true })
mkdirSync(releaseDir)

const manifest = readdirSync(join(root, 'packages')).map((dir) => {
  const pkgDir = join(root, 'packages', dir)
  const { name, version } = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'))
  run(`pnpm pack --pack-destination "${releaseDir}"`, pkgDir)
  return { name, version, file: `${name.replace('@', '').replace('/', '-')}-${version}.tgz` }
})
writeFileSync(join(releaseDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)

const spec = (file) => `file:../CMS_mini/release/${file}`
console.log(`\nPacked ${manifest.length} packages into release/. In the consuming project add:\n`)
console.log('package.json → "dependencies":')
for (const p of manifest) console.log(`  "${p.name}": "${spec(p.file)}",`)
console.log('\npnpm-workspace.yaml (lets the packages find each other):')
console.log('overrides:')
for (const p of manifest) console.log(`  '${p.name}': ${spec(p.file)}`)
