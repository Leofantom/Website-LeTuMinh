import { CMS_STORAGE, type CmsStorageAdapter } from '@mini-cms/core'
import { Controller, ForbiddenException, Get, HttpCode, Inject, NotFoundException, Param, Put, Query, Req, Res } from '@nestjs/common'
import type { Request, Response } from 'express'
import { DiskStorageAdapter, MEDIA_KEY } from './disk-storage.adapter'

const keyOf = (param: string | string[]) => (Array.isArray(param) ? param.join('/') : param)

/** Serves disk-stored images. Inactive when images live in S3/Supabase Storage. */
@Controller()
export class MediaController {
  constructor(@Inject(CMS_STORAGE) private readonly storage: CmsStorageAdapter) {}

  @Put('uploads/*key')
  @HttpCode(204)
  async upload(@Param('key') param: string | string[], @Query() query: Record<string, unknown>, @Req() req: Request): Promise<void> {
    const key = keyOf(param)
    if (!(this.storage instanceof DiskStorageAdapter) || !MEDIA_KEY.test(key)) throw new NotFoundException()
    if (!this.storage.verifyUpload(key, Number(query.expires), String(query.signature))) throw new ForbiddenException()
    if (!Buffer.isBuffer(req.body)) throw new NotFoundException()
    await this.storage.putObject({ key, body: req.body, contentType: '' })
  }

  @Get('media/*key')
  async read(@Param('key') param: string | string[], @Res() res: Response): Promise<void> {
    const key = keyOf(param)
    const object = this.storage instanceof DiskStorageAdapter && MEDIA_KEY.test(key) ? await this.storage.getObject(key) : null
    if (!object) throw new NotFoundException()
    res.setHeader('Content-Type', object.contentType)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    // An SVG opened directly must never run scripts on this origin.
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox")
    res.setHeader('Cache-Control', 'public, max-age=86400')
    res.send(object.body)
  }
}
