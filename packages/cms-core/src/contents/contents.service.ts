import { Inject, Injectable } from '@nestjs/common'
import type { CmsContentDto, CmsDeletedDto, CmsInputSchemas, CmsReorderResultDto } from '@mini-cms/contracts'
import type { z } from 'zod'
import type { CmsActor } from '../adapters/auth'
import { AuditLogService } from '../audit/audit-log.service'
import { computeDiff } from '../audit/diff'
import { CmsCacheService } from '../cache/cms-cache.service'
import { cmsError } from '../errors/cms-http.exception'
import { parseInput } from '../http/parse-input'
import { toContentDto } from '../pages/page.mapper'
import type { CmsBlockRow, CmsContentRow, CmsPageRow, CmsPrismaClient } from '../prisma/types'
import { mapAtPaths, mapStringOrLocalized } from '../registry/field-path'
import { CmsRegistryService } from '../registry/registry.service'
import { assertSameIds } from '../reorder/reorder'
import { HtmlSanitizer } from '../sanitize/html-sanitizer'
import { CMS_PRISMA } from '../tokens'

export type CreateContentBody = z.input<CmsInputSchemas['createContent']>
export type UpdateContentBody = z.input<CmsInputSchemas['updateContent']>

@Injectable()
export class ContentsService {
  constructor(
    @Inject(CMS_PRISMA) private readonly prisma: CmsPrismaClient,
    @Inject(CmsRegistryService) private readonly registry: CmsRegistryService,
    @Inject(HtmlSanitizer) private readonly sanitizer: HtmlSanitizer,
    @Inject(AuditLogService) private readonly audit: AuditLogService,
    @Inject(CmsCacheService) private readonly cache: CmsCacheService,
  ) {}

  private async blockContext(blockId: string): Promise<{ block: CmsBlockRow; page: CmsPageRow }> {
    const block = await this.prisma.cmsBlock.findUnique({ where: { id: blockId } })
    if (!block) throw cmsError('CMS_BLOCK_NOT_FOUND')
    const page = await this.prisma.cmsPage.findUnique({ where: { id: block.pageId } })
    if (!page) throw cmsError('CMS_PAGE_NOT_FOUND')
    return { block, page }
  }

  private async contentOrThrow(id: string): Promise<CmsContentRow> {
    const content = await this.prisma.cmsContent.findUnique({ where: { id } })
    if (!content) throw cmsError('CMS_CONTENT_NOT_FOUND')
    return content
  }

  /** Validates against the content type schema, then sanitizes HTML fields. */
  private preparePayload(contentType: string, payload: unknown): Record<string, unknown> {
    const parsed = this.registry.parseContent(contentType, payload)
    return mapAtPaths(parsed, this.registry.htmlFieldsOf(contentType), (value) =>
      mapStringOrLocalized(value, (html) => this.sanitizer.sanitize(html)),
    )
  }

  async create(blockId: string, raw: CreateContentBody, actor: CmsActor): Promise<CmsContentDto> {
    const input = parseInput(this.registry.inputs.createContent, raw)
    const { block, page } = await this.blockContext(blockId)
    this.registry.assertContentAllowed(block.blockType, input.contentType)
    const max = this.registry.maxContentsOf(block.blockType)
    if (max !== undefined && (await this.prisma.cmsContent.count({ where: { blockId } })) >= max) {
      throw cmsError('CMS_BLOCK_CONTENT_LIMIT', { maxContents: max })
    }
    const content = this.preparePayload(input.contentType, input.content)
    const last = await this.prisma.cmsContent.findFirst({ where: { blockId }, orderBy: { displayOrder: 'desc' } })

    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.cmsContent.create({
        data: {
          blockId,
          contentType: input.contentType,
          content,
          displayOrder: input.displayOrder ?? (last ? last.displayOrder + 1 : 0),
        },
      })
      await this.audit.record(tx, {
        actorId: actor.id,
        entityType: 'content',
        entityId: row.id,
        action: 'create',
        diff: computeDiff({}, { contentType: input.contentType, content }),
      })
      return row
    })
    await this.cache.invalidatePages(page.slug)
    return toContentDto(created)
  }

  async update(id: string, raw: UpdateContentBody, actor: CmsActor): Promise<CmsContentDto> {
    const input = parseInput(this.registry.inputs.updateContent, raw)
    const existing = await this.contentOrThrow(id)
    const { page } = await this.blockContext(existing.blockId)
    const content = this.preparePayload(existing.contentType, input.content)

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.cmsContent.update({ where: { id }, data: { content } })
      await this.audit.record(tx, {
        actorId: actor.id,
        entityType: 'content',
        entityId: id,
        action: 'update',
        diff: computeDiff({ content: existing.content }, { content }),
      })
      return row
    })
    await this.cache.invalidatePages(page.slug)
    return toContentDto(updated)
  }

  async remove(id: string, actor: CmsActor): Promise<CmsDeletedDto> {
    const existing = await this.contentOrThrow(id)
    const { page } = await this.blockContext(existing.blockId)
    await this.prisma.$transaction(async (tx) => {
      await tx.cmsContent.delete({ where: { id } })
      await this.audit.record(tx, {
        actorId: actor.id,
        entityType: 'content',
        entityId: id,
        action: 'delete',
        diff: computeDiff({ contentType: existing.contentType, content: existing.content }, {}),
      })
    })
    await this.cache.invalidatePages(page.slug)
    return { id }
  }

  async reorder(blockId: string, order: string[], actor: CmsActor): Promise<CmsReorderResultDto> {
    const { page } = await this.blockContext(blockId)
    const contents = await this.prisma.cmsContent.findMany({ where: { blockId } })
    assertSameIds(
      contents.map((c) => c.id),
      order,
    )
    await this.prisma.$transaction(async (tx) => {
      for (const [displayOrder, id] of order.entries()) {
        await tx.cmsContent.update({ where: { id }, data: { displayOrder } })
      }
      await this.audit.record(tx, {
        actorId: actor.id,
        entityType: 'block',
        entityId: blockId,
        action: 'reorder',
        diff: {
          before: { contents: [...contents].sort((a, b) => a.displayOrder - b.displayOrder).map((c) => c.id) },
          after: { contents: order },
        },
      })
    })
    await this.cache.invalidatePages(page.slug)
    return { items: order.map((id, displayOrder) => ({ id, displayOrder })) }
  }
}
