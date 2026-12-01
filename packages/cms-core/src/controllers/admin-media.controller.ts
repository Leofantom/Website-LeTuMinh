import { Body, Get, HttpCode, Inject, Post, Query } from '@nestjs/common'
import { CmsController, CmsRequire } from '../http/cms-require.decorator'
import { parseInput } from '../http/parse-input'
import { MediaService } from '../media/media.service'
import { CmsRegistryService } from '../registry/registry.service'

@CmsController('admin/cms')
export class AdminMediaController {
  constructor(
    @Inject(MediaService) private readonly media: MediaService,
    @Inject(CmsRegistryService) private readonly registry: CmsRegistryService,
  ) {}

  @Get('registry')
  @CmsRequire('read')
  registryInfo() {
    return this.registry.toDto()
  }

  @Post('media/presign')
  @HttpCode(200)
  @CmsRequire('manage')
  presign(@Body() body: unknown) {
    return this.media.presign(body)
  }

  @Post('media/confirm')
  @HttpCode(200)
  @CmsRequire('manage')
  confirm(@Body() body: unknown) {
    return this.media.confirm(body)
  }

  @Get('media/preview-url')
  @CmsRequire('read')
  previewUrl(@Query() query: unknown) {
    return this.media.previewUrl(parseInput(this.registry.inputs.mediaKeyQuery, query).objectKey)
  }
}
