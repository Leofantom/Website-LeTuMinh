import { resolve } from 'node:path'
import type { INestApplication } from '@nestjs/common'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { raw } from 'express'
import { APP_DIR, requireEnv } from './env'

export const configureApp = (app: INestApplication) => {
  requireEnv('ADMIN_EMAIL')
  requireEnv('ADMIN_PASSWORD', 12)
  const express = app as NestExpressApplication
  express.disable('x-powered-by')
  express.useBodyParser('json', { limit: '2mb' })
  express.use('/uploads', raw({ type: () => true, limit: '11mb' }))
  express.useStaticAssets(resolve(APP_DIR, 'public'), { prefix: '/assets/' })
  return app
}
