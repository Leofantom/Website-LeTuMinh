import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import type { INestApplication } from '@nestjs/common'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { type NextFunction, raw, type Request, type Response } from 'express'
import { APP_DIR, requireEnv } from './env'

export const configureApp = (app: INestApplication) => {
  requireEnv('ADMIN_EMAIL')
  requireEnv('ADMIN_PASSWORD', 8)
  const express = app as NestExpressApplication
  express.disable('x-powered-by')
  // Behind the host's HTTPS proxy: real client IP for the login limit, secure cookies.
  if (process.env.NODE_ENV === 'production') express.set('trust proxy', 1)
  // Songs carry their MusicXML (a few MB at most); the editor preview posts the same data as a form.
  express.useBodyParser('json', { limit: '12mb' })
  express.useBodyParser('urlencoded', { limit: '12mb', extended: false })
  express.use('/uploads', raw({ type: () => true, limit: '11mb' }))
  express.use('/api/backup/restore', raw({ type: () => true, limit: '11mb' }))
  express.useStaticAssets(resolve(APP_DIR, 'public'), { prefix: '/assets/' })
  // Score rendering (OpenSheetMusicDisplay) and piano playback (WebAudioFont), served from node_modules.
  express.useStaticAssets(resolve(APP_DIR, 'node_modules/opensheetmusicdisplay/build'), { prefix: '/assets/vendor/osmd/', maxAge: '7d' })
  express.useStaticAssets(resolve(APP_DIR, 'node_modules/webaudiofont/npm/dist'), { prefix: '/assets/vendor/webaudiofont/', maxAge: '7d' })
  serveAdmin(express)
  return app
}

/** Built admin (pnpm --filter letuminh-admin build); in development Vite serves it on port 5176 instead. */
const serveAdmin = (express: NestExpressApplication) => {
  const dir = process.env.ADMIN_DIR ?? resolve(APP_DIR, '../letuminh-admin/dist')
  const index = resolve(dir, 'index.html')
  if (!existsSync(index)) return
  express.useStaticAssets(resolve(dir, 'tinymce'), { prefix: '/tinymce/', maxAge: '7d' })
  express.useStaticAssets(resolve(dir, 'assets'), { prefix: '/admin/assets/', maxAge: '1y', immutable: true })
  express.use(/^\/admin(\/.*)?$/, (req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    res.setHeader('Cache-Control', 'no-cache')
    res.sendFile(index)
  })
}
