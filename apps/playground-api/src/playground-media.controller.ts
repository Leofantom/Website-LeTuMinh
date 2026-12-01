import { Controller, Get, HttpCode, Inject, NotFoundException, Param, Put, Req, Res } from '@nestjs/common'
import { CMS_STORAGE, type CmsStorageAdapter } from '@mini-cms/core'
import type { Request, Response } from 'express'

const KEY = /^[a-z0-9-]+\/[a-z0-9-]+\/[A-Za-z0-9-]+\.[A-Za-z0-9]+$/

const keyOf = (param: string | string[]) => (Array.isArray(param) ? param.join('/') : param)

/**
 * ⚠️ PLAYGROUND ONLY: simulates S3 presigned URLs with PUT/GET endpoints backed by in-memory storage.
 * Real projects use S3StorageAdapter (S3/MinIO/Supabase/R2) — the browser PUTs directly to the bucket.
 */
@Controller('playground')
export class PlaygroundMediaController {
  constructor(@Inject(CMS_STORAGE) private readonly storage: CmsStorageAdapter) {}

  @Put('uploads/*key')
  @HttpCode(204)
  async upload(@Param('key') param: string | string[], @Req() req: Request): Promise<void> {
    const key = keyOf(param)
    if (!KEY.test(key) || !Buffer.isBuffer(req.body)) throw new NotFoundException()
    await this.storage.putObject({ key, body: req.body, contentType: req.headers['content-type'] ?? 'application/octet-stream' })
  }

  @Get('media/*key')
  async read(@Param('key') param: string | string[], @Res() res: Response): Promise<void> {
    const key = keyOf(param)
    const object = KEY.test(key) ? await this.storage.getObject(key) : null
    if (!object) throw new NotFoundException()
    res.setHeader('Content-Type', object.contentType)
    res.setHeader('Cache-Control', 'public, max-age=300')
    res.send(object.body)
  }
}
