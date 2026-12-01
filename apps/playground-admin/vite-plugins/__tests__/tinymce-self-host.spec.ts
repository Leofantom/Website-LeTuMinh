import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { copyTinymce, createTinymceMiddleware, resolveTinymceDir } from '../tinymce-self-host'

const temps: string[] = []
const servers: Server[] = []
const tempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'tinymce-test-'))
  temps.push(dir)
  return dir
}
afterEach(() => {
  servers.splice(0).forEach((s) => s.close())
  temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true }))
})

/** Starts a server that mounts the middleware under /tinymce like connect does (prefix stripped). */
const serve = async (root: string) => {
  const middleware = createTinymceMiddleware(root)
  const server = createServer((req, res) => {
    if (!req.url?.startsWith('/tinymce/')) {
      res.statusCode = 200
      res.end('<!doctype html>spa-fallback')
      return
    }
    req.url = req.url.slice('/tinymce'.length)
    middleware(req, res)
  })
  servers.push(server)
  await new Promise<void>((r) => server.listen(0, r))
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

const fakeTinymce = () => {
  const root = tempDir()
  mkdirSync(join(root, 'skins'), { recursive: true })
  writeFileSync(join(root, 'tinymce.min.js'), 'window.tinymce={}')
  writeFileSync(join(root, 'skins', 'skin.min.css'), '.x{}')
  writeFileSync(join(root, 'tinymce.d.ts'), 'declare const x: 1')
  return root
}

describe('TinyMCE self-host (no public/ copy needed)', () => {
  it('resolves the installed tinymce package (so a fresh clone works after pnpm install)', () => {
    expect(existsSync(join(resolveTinymceDir(), 'tinymce.min.js'))).toBe(true)
  })

  it('dev middleware serves tinymce.min.js as JavaScript, not the SPA HTML fallback', async () => {
    const base = await serve(fakeTinymce())
    const res = await fetch(`${base}/tinymce/tinymce.min.js`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toMatch(/javascript/)
    expect(await res.text()).toBe('window.tinymce={}')
    const css = await fetch(`${base}/tinymce/skins/skin.min.css?v=1`)
    expect(css.headers.get('content-type')).toMatch(/css/)
  })

  it('missing files and path traversal → 404 (never HTML)', async () => {
    const base = await serve(fakeTinymce())
    expect((await fetch(`${base}/tinymce/khong-co.js`)).status).toBe(404)
    expect((await fetch(`${base}/tinymce/..%2F..%2Fetc%2Fpasswd`)).status).toBe(404)
  })

  it('build copy puts tinymce into outDir/tinymce without .d.ts files', () => {
    const root = fakeTinymce()
    const out = join(tempDir(), 'dist', 'tinymce')
    copyTinymce(root, out)
    expect(readFileSync(join(out, 'tinymce.min.js'), 'utf8')).toBe('window.tinymce={}')
    expect(existsSync(join(out, 'skins', 'skin.min.css'))).toBe(true)
    expect(existsSync(join(out, 'tinymce.d.ts'))).toBe(false)
  })
})
