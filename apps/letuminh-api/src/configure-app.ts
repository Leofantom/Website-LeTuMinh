import { resolve } from 'node:path'
import type { INestApplication } from '@nestjs/common'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { raw } from 'express'
import { APP_DIR, requireEnv } from './env'

export const configureApp = (app: INestApplication) => {
  requireEnv('ADMIN_EMAIL')
  requireEnv('ADMIN_PASSWORD', 8)
  const express = app as NestExpressApplication
  express.disable('x-powered-by')
  // Songs carry their MusicXML (a few MB at most); the editor preview posts the same data as a form.
  express.useBodyParser('json', { limit: '12mb' })
  express.useBodyParser('urlencoded', { limit: '12mb', extended: false })
  express.use('/uploads', raw({ type: () => true, limit: '11mb' }))
  express.useStaticAssets(resolve(APP_DIR, 'public'), { prefix: '/assets/' })
  // Score rendering (OpenSheetMusicDisplay) and piano playback (WebAudioFont), served from node_modules.
  express.useStaticAssets(resolve(APP_DIR, 'node_modules/opensheetmusicdisplay/build'), { prefix: '/assets/vendor/osmd/', maxAge: '7d' })
  express.useStaticAssets(resolve(APP_DIR, 'node_modules/webaudiofont/npm/dist'), { prefix: '/assets/vendor/webaudiofont/', maxAge: '7d' })
  return app
}
