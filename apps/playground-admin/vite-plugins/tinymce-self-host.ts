/**
 * Self-hosts TinyMCE straight from node_modules (no CDN, no copy into public/):
 * - dev: serves `<base>/*` from the installed tinymce package
 * - build: copies the package into `<outDir>/<base>`
 * A fresh clone therefore has TinyMCE right after `pnpm install`, however Vite is started.
 */
import { cpSync, createReadStream, existsSync, rmSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createRequire } from 'node:module'
import { dirname, extname, join, relative, resolve, sep } from 'node:path'
import type { Plugin } from 'vite'

const MIME: Record<string, string> = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
}

export const resolveTinymceDir = (): string =>
  dirname(createRequire(import.meta.url).resolve('tinymce/package.json'))

const isShippedFile = (root: string, file: string) => {
  const rel = relative(root, file)
  return !rel.split(sep).includes('node_modules') && !rel.endsWith('.d.ts')
}

/** Connect middleware; `req.url` is relative to the mount point (e.g. `/tinymce.min.js`). */
export const createTinymceMiddleware = (root: string) => {
  const base = resolve(root)
  return (req: IncomingMessage, res: ServerResponse) => {
    let pathname: string
    try {
      pathname = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/')
    } catch {
      pathname = ''
    }
    const file = resolve(base, `.${pathname}`)
    const inside = file.startsWith(base + sep)
    if (!pathname || !inside || !existsSync(file) || !statSync(file).isFile() || !isShippedFile(base, file)) {
      res.statusCode = 404
      res.setHeader('Content-Type', 'text/plain; charset=utf-8')
      res.end('TinyMCE file not found')
      return
    }
    res.statusCode = 200
    res.setHeader('Content-Type', MIME[extname(file)] ?? 'application/octet-stream')
    createReadStream(file).pipe(res)
  }
}

export const copyTinymce = (root: string, target: string) => {
  if (existsSync(target)) rmSync(target, { recursive: true, force: true })
  cpSync(root, target, { recursive: true, filter: (src) => src === root || isShippedFile(root, src) })
}

export const tinymceSelfHost = (options: { base?: string } = {}): Plugin => {
  const base = `/${(options.base ?? '/tinymce').replace(/^\/+|\/+$/g, '')}`
  let outDir = 'dist'
  return {
    name: 'mini-cms:tinymce-self-host',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      // Registered directly (not returned) so it runs before Vite's SPA HTML fallback.
      server.middlewares.use(base, createTinymceMiddleware(resolveTinymceDir()))
    },
    closeBundle() {
      copyTinymce(resolveTinymceDir(), join(outDir, base.slice(1)))
    },
  }
}
