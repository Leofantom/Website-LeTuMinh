import { PublicPagesService } from '@mini-cms/core'
import { Controller, Get, HttpException, Inject, Query, Res } from '@nestjs/common'
import type { Response } from 'express'
import { renderHome } from './home'

export const HOME_SLUG = 'trang-chu'

const message = (text: string) =>
  `<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Lê Tự Minh</title><link rel="stylesheet" href="/assets/site.css"><body><main class="wrap" style="padding-top:30vh;text-align:center"><h1>${text}</h1></main></body></html>`

@Controller()
export class SiteController {
  constructor(@Inject(PublicPagesService) private readonly pages: PublicPagesService) {}

  @Get()
  async home(@Query('preview') token: unknown, @Res() res: Response): Promise<void> {
    const preview = typeof token === 'string' && token !== ''
    const siteUrl = process.env.SITE_URL ?? 'http://localhost:3100'
    res.setHeader('Cache-Control', preview ? 'no-store' : 'no-cache')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    try {
      const page = preview ? await this.pages.getPreviewPage(HOME_SLUG, token) : await this.pages.getPublishedPage(HOME_SLUG)
      res.type('html').send(renderHome(page, { siteUrl, preview }))
    } catch (error) {
      if (!(error instanceof HttpException)) throw error
      // A site without a published home page (fresh database) is still up: hosts health-check "/".
      if (!preview) return void res.type('html').send(message('Trang đang được cập nhật'))
      res.status(error.getStatus()).type('html').send(message('Liên kết xem trước đã hết hạn'))
    }
  }
}
