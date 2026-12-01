import { Body, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query } from '@nestjs/common'
import type { CmsActor } from '../adapters/auth'
import { AuditLogService } from '../audit/audit-log.service'
import { CmsController, CmsRequire, CurrentCmsActor } from '../http/cms-require.decorator'
import { PagesService, type CreatePageBody, type UpdatePageBody } from '../pages/pages.service'
import { PreviewTokenService } from '../preview/preview-token.service'

const PAGE = { type: 'page', param: 'id' } as const

@CmsController('admin/cms/pages')
export class AdminPagesController {
  constructor(
    @Inject(PagesService) private readonly pages: PagesService,
    @Inject(AuditLogService) private readonly audit: AuditLogService,
    @Inject(PreviewTokenService) private readonly preview: PreviewTokenService,
  ) {}

  @Get()
  @CmsRequire('read')
  list(@Query() query: unknown) {
    return this.pages.list(query)
  }

  @Get(':id')
  @CmsRequire('read', PAGE)
  detail(@Param('id') id: string) {
    return this.pages.getDetail(id)
  }

  @Get(':id/audit-logs')
  @CmsRequire('read', PAGE)
  auditLogs(@Param('id') id: string, @Query() query: unknown) {
    return this.audit.listForPage(id, query)
  }

  @Post()
  @CmsRequire('manage')
  create(@Body() body: CreatePageBody, @CurrentCmsActor() actor: CmsActor) {
    return this.pages.create(body, actor)
  }

  @Patch(':id')
  @CmsRequire('manage', PAGE)
  update(@Param('id') id: string, @Body() body: UpdatePageBody, @CurrentCmsActor() actor: CmsActor) {
    return this.pages.update(id, body, actor)
  }

  @Delete(':id')
  @CmsRequire('manage', PAGE)
  remove(@Param('id') id: string, @CurrentCmsActor() actor: CmsActor) {
    return this.pages.remove(id, actor)
  }

  @Post(':id/publish')
  @HttpCode(200)
  @CmsRequire('publish', PAGE)
  publish(@Param('id') id: string, @CurrentCmsActor() actor: CmsActor) {
    return this.pages.transition(id, 'publish', actor)
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  @CmsRequire('publish', PAGE)
  unpublish(@Param('id') id: string, @CurrentCmsActor() actor: CmsActor) {
    return this.pages.transition(id, 'unpublish', actor)
  }

  @Post(':id/archive')
  @HttpCode(200)
  @CmsRequire('publish', PAGE)
  archive(@Param('id') id: string, @CurrentCmsActor() actor: CmsActor) {
    return this.pages.transition(id, 'archive', actor)
  }

  @Post(':id/preview-token')
  @HttpCode(200)
  @CmsRequire('manage', PAGE)
  async previewToken(@Param('id') id: string) {
    return this.preview.issue(await this.pages.findRowOrThrow(id))
  }
}
