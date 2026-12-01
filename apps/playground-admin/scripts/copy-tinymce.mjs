// Copy self-hosted TinyMCE from node_modules into public/tinymce (no CDN).
import { cpSync, existsSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const source = dirname(require.resolve('tinymce/package.json'))
const target = join(process.cwd(), 'public', 'tinymce')
if (existsSync(target)) rmSync(target, { recursive: true, force: true })
cpSync(source, target, {
  recursive: true,
  filter: (src) => !src.includes('node_modules') && !src.endsWith('.d.ts'),
})
console.log(`Đã copy TinyMCE → ${target}`)
