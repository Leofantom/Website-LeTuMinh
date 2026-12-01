import { Inject, Injectable } from '@nestjs/common'
import type { PublicCmsPage } from '@mini-cms/contracts'
import { CmsCacheService } from '../cache/cms-cache.service'
import { cmsError } from '../errors/cms-http.exception'
import { PreviewTokenService } from '../preview/preview-token.service'
import type { CmsPageWithTree, CmsPrismaClient } from '../prisma/types'
import { CMS_PRISMA } from '../tokens'
import { PageTreeBuilder } from './page-tree.builder'

const treeInclude = (onlyVisible: boolean) => ({
  blocks: {
    ...(onlyVisible ? { where: { isVisible: true } } : {}),
    orderBy: { displayOrder: 'asc' },
    include: { contents: { orderBy: { displayOrder: 'asc' } } },
  },
})

@Injectable()
export class PublicPagesService {
  constructor(
    @Inject(CMS_PRISMA) private readonly prisma: CmsPrismaClient,
    @Inject(CmsCacheService) private readonly cache: CmsCacheService,
    @Inject(PreviewTokenService) private readonly preview: PreviewTokenService,
    @Inject(PageTreeBuilder) private readonly builder: PageTreeBuilder,
  ) {}

  async getPublishedPage(slug: string): Promise<PublicCmsPage> {
    const cached = await this.cache.getPage<PublicCmsPage>(slug)
    if (cached) return cached
    const page = await this.prisma.cmsPage.findUnique<CmsPageWithTree>({ where: { slug }, include: treeInclude(true) })
    if (!page || page.status !== 'published') throw cmsError('CMS_PAGE_NOT_FOUND')
    const result = this.builder.build(page)
    await this.cache.setPage(slug, result)
    return result
  }

  /** Preview of an unpublished page (hidden blocks included). Never cached. */
  async getPreviewPage(slug: string, token: string): Promise<PublicCmsPage> {
    const { pageId } = this.preview.verify(token)
    const page = await this.prisma.cmsPage.findUnique<CmsPageWithTree>({ where: { slug }, include: treeInclude(false) })
    if (!page || page.id !== pageId) throw cmsError('CMS_PREVIEW_TOKEN_EXPIRED')
    return this.builder.build(page, { includeHidden: true })
  }
}
