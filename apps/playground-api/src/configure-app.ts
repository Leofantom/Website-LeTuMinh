import type { INestApplication } from '@nestjs/common'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { raw } from 'express'

/** Shared app configuration for main.ts and e2e tests. */
export const configureApp = (app: INestApplication) => {
  const express = app as NestExpressApplication
  // Rich text with pasted base64 images can be large → raise the JSON limit (Express default is 100 KB).
  express.useBodyParser('json', { limit: '2mb' })
  // The simulated upload endpoint receives raw binary files.
  express.use('/playground/uploads', raw({ type: () => true, limit: '20mb' }))
  express.enableCors({ origin: true })
  return app
}
