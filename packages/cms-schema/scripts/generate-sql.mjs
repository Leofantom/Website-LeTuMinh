// Generates sql/0001_cms_init.sql from prisma/cms.prisma (the fragment has no datasource, so one is prepended temporarily).
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'mini-cms-'))
const full = join(dir, 'schema.prisma')
writeFileSync(
  full,
  'datasource db {\n  provider = "postgresql"\n  url      = env("DATABASE_URL")\n}\n\n' + readFileSync('prisma/cms.prisma', 'utf8'),
)
const sql = execFileSync('npx', ['prisma', 'migrate', 'diff', '--from-empty', '--to-schema-datamodel', full, '--script'], {
  encoding: 'utf8',
  shell: true,
  env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://x:x@localhost:5432/x' },
})
writeFileSync(
  'sql/0001_cms_init.sql',
  '-- Mini Product CMS — migration khởi tạo (Postgres ≥ 13).\n' +
    '-- Sinh tự động từ prisma/cms.prisma bằng: pnpm sql:generate\n' +
    '-- Tương thích bảng CMS của Musica, không có FK tới bảng users.\n\n' +
    sql,
)
rmSync(dir, { recursive: true, force: true })
console.log('Đã ghi sql/0001_cms_init.sql')
