import { Inject, Injectable } from '@nestjs/common'
import { CMS_COLLECTION_SCOPE, type CmsPermissionContext } from '../adapters/auth'
import type { ResolvedCmsOptions } from '../config/options'
import { cmsError } from '../errors/cms-http.exception'
import type { CmsResourceType } from '../http/metadata'
import type { CmsPrismaClient } from '../prisma/types'
import { CMS_OPTIONS, CMS_PRISMA } from '../tokens'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const NOT_FOUND = { page: 'CMS_PAGE_NOT_FOUND', block: 'CMS_BLOCK_NOT_FOUND', content: 'CMS_CONTENT_NOT_FOUND' } as const

/** Resolves the parent page from a route param (pageId/blockId/contentId) → scope for CmsAuthAdapter.can(). */
@Injectable()
export class PageScopeService {
  constructor(
    @Inject(CMS_PRISMA) private readonly prisma: CmsPrismaClient,
    @Inject(CMS_OPTIONS) private readonly options: ResolvedCmsOptions,
  ) {}

  async resolve(
    resource: { type: CmsResourceType; param: string } | undefined,
    params: Record<string, string | undefined>,
  ): Promise<CmsPermissionContext> {
    if (!resource) return { scope: CMS_COLLECTION_SCOPE }
    const id = params[resource.param]
    // Non-UUID ids → 404 right away (avoids Postgres @db.Uuid type errors).
    if (!id || !UUID.test(id)) throw cmsError(NOT_FOUND[resource.type])

    let pageId = id
    if (resource.type === 'content') {
      const content = await this.prisma.cmsContent.findUnique({ where: { id } })
      if (!content) throw cmsError('CMS_CONTENT_NOT_FOUND')
      pageId = await this.pageIdOfBlock(content.blockId, 'CMS_CONTENT_NOT_FOUND')
    } else if (resource.type === 'block') {
      pageId = await this.pageIdOfBlock(id, 'CMS_BLOCK_NOT_FOUND')
    }

    const page = await this.prisma.cmsPage.findUnique({ where: { id: pageId } })
    if (!page) throw cmsError(NOT_FOUND[resource.type])
    return { scope: this.options.scopeResolver({ id: page.id, slug: page.slug }), pageId: page.id }
  }

  private async pageIdOfBlock(blockId: string, code: 'CMS_BLOCK_NOT_FOUND' | 'CMS_CONTENT_NOT_FOUND') {
    const block = await this.prisma.cmsBlock.findUnique({ where: { id: blockId } })
    if (!block) throw cmsError(code)
    return block.pageId
  }
}
