#!/usr/bin/env node
/**
 * Local PostgreSQL 17 without Docker or admin rights: node scripts/local-db.mjs start|stop|status
 * Data lives in .data/postgres (git-ignored). Only listens on 127.0.0.1:54329.
 * Uses the embedded binaries from tools/ (cd tools && npm install) for this OS, or pg_ctl/initdb from PATH
 * (e.g. Homebrew postgresql@17 on macOS).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const platform = { win32: 'windows', darwin: 'darwin', linux: 'linux' }[process.platform]
const embedded = join(root, `tools/node_modules/@embedded-postgres/${platform}-${process.arch}/native/bin`)
const bin = existsSync(embedded) ? embedded : null
const exe = (name) => (bin ? join(bin, process.platform === 'win32' ? `${name}.exe` : name) : name)
const home = join(root, '.data')
const data = join(home, 'postgres')

const run = (name, args) => {
  const result = spawnSync(exe(name), args, { stdio: 'ignore', windowsHide: true })
  if (result.error) throw new Error(`Không tìm thấy PostgreSQL (${name}). Chạy "cd tools && npm install", hoặc cài PostgreSQL 17 (macOS: brew install postgresql@17).`)
  return result.status
}
const isRunning = () => run('pg_ctl', ['status', '-D', data]) === 0

const start = () => {
  if (!existsSync(join(data, 'PG_VERSION'))) {
    mkdirSync(home, { recursive: true })
    const pw = join(home, 'pw.tmp')
    writeFileSync(pw, 'cms')
    const status = run('initdb', ['-D', data, '-U', 'cms', '-A', 'scram-sha-256', `--pwfile=${pw}`, '-E', 'UTF8', '--locale=C'])
    rmSync(pw)
    if (status !== 0) throw new Error(`initdb failed (exit ${status})`)
  }
  if (isRunning()) return console.log('Database: already running on 127.0.0.1:54329')
  const status = run('pg_ctl', ['start', '-w', '-D', data, '-l', join(home, 'postgres.log'), '-o', '-p 54329 -h 127.0.0.1'])
  if (status !== 0) throw new Error('PostgreSQL failed to start, see .data/postgres.log')
  console.log('Database: running on 127.0.0.1:54329')
}

const command = process.argv[2]
if (command === 'start') start()
else if (command === 'stop') run('pg_ctl', ['stop', '-m', 'fast', '-D', data])
else if (command === 'status') console.log(isRunning() ? 'running' : 'stopped')
else throw new Error('Usage: node scripts/local-db.mjs start|stop|status')
