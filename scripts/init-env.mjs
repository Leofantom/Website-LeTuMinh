#!/usr/bin/env node
/** Creates apps/letuminh-api/.env with random secrets. Never overwrites an existing file. */
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const file = (name) => fileURLToPath(new URL(`../apps/letuminh-api/${name}`, import.meta.url))
if (!existsSync(file('.env'))) {
  const example = readFileSync(file('.env.example'), 'utf8')
  writeFileSync(file('.env'), example.replace(/=GENERATE/g, () => `=${randomBytes(24).toString('base64url')}`))
  console.log('Created apps/letuminh-api/.env')
}
