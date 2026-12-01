import { Get, Header, Inject, Param, Query } from '@nestjs/common'
import { cmsError } from '../errors/cms-http.exception'
import { CmsController } from '../http/cms-require.decorator'
import { PublicPagesService } from '../public/public-pages.service'

/** Public API: no @CmsRequire, so the guard lets requests through. */
@CmsController('cms/pages')
export class PublicPagesController {
  constructor(@Inject(PublicPagesService) private readonly pages: PublicPagesService) {}

  @Get(':slug')
  @Header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300')
  page(@Param('slug') slug: string) {
    return this.pages.getPublishedPage(slug)
  }

  @Get(':slug/preview')
  @Header('Cache-Control', 'no-store')
  preview(@Param('slug') slug: string, @Query('token') token: unknown) {
    if (typeof token !== 'string' || !token) throw cmsError('CMS_PREVIEW_TOKEN_EXPIRED')
    return this.pages.getPreviewPage(slug, token)
  }
}
