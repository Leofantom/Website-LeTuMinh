#!/usr/bin/env node
/** Starts database, API + website (3100) and admin (5176). Ctrl+C stops everything. */
import { spawn, spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const db = (cmd) => spawnSync(process.execPath, ['scripts/local-db.mjs', cmd], { cwd: root, stdio: 'inherit' }).status
if (db('start') !== 0) process.exit(1)

const run = (app, args) => spawn(process.execPath, args, { cwd: resolve(root, 'apps', app), stdio: 'inherit' })
const children = [
  run('letuminh-api', ['node_modules/tsx/dist/cli.mjs', 'src/main.ts']),
  run('letuminh-admin', [resolve(root, 'node_modules/vite/bin/vite.js')]),
]
console.log('\nQuản trị: http://localhost:5176/admin/pages\n')

let stopping = false
const stop = () => {
  if (stopping) return
  stopping = true
  for (const child of children) child.kill()
  db('stop')
  process.exit()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
for (const child of children) child.on('exit', stop)
