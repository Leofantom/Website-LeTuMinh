#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compareCmsSchemas } from './check-compat'

/** Usage: mini-cms-check-compat <path/to/project/schema.prisma> */
const target = process.argv[2]
if (!target) {
  console.error('Cách dùng: mini-cms-check-compat <path/to/schema.prisma>')
  process.exit(2)
}

const expected = readFileSync(join(__dirname, '..', 'prisma', 'cms.prisma'), 'utf8')
const diffs = compareCmsSchemas(expected, readFileSync(target, 'utf8'))

if (diffs.length === 0) {
  console.log('✔ Schema CMS tương thích với @mini-cms/schema')
  process.exit(0)
}
console.error(`✘ Có ${diffs.length} khác biệt:`)
for (const d of diffs) console.error(`  - ${d}`)
process.exit(1)
