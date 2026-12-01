import { Inject, Injectable } from '@nestjs/common'
import {
  parseLocalizedText,
  serializeLocalizedText,
  type CmsBlockDto,
  type CmsDeletedDto,
  type CmsInputSchemas,
  type CmsReorderResultDto,
} from '@mini-cms/contracts'
import type { z } from 'zod'
import type { CmsActor } from '../adapters/auth'
import { AuditLogService } from '../audit/audit-log.service'
import { computeDiff } from '../audit/diff'
import { CmsCacheService } from '../cache/cms-cache.service'
import { cmsError } from '../errors/cms-http.exception'
import { parseInput } from '../http/parse-input'
import { toBlockDto } from '../pages/page.mapper'
import { isPrismaError, type CmsBlockRow, type CmsPageRow, type CmsPrismaClient } from '../prisma/types'
import { CmsRegistryService } from '../registry/registry.service'
import { assertSameIds } from '../reorder/reorder'
import { CMS_PRISMA } from '../tokens'

export type CreateBlockBody = z.input<CmsInputSchemas['createBlock']>
export type UpdateBlockBody = z.input<CmsInputSchemas['updateBlock']>

@Injectable()
export class BlocksService {
  constructor(
    @Inject(CMS_PRISMA) private readonly prisma: CmsPrismaClient,
    @Inject(CmsRegistryService) private readonly registry: CmsRegistryService,
    @Inject(AuditLogService) private readonly audit: AuditLogService,
    @Inject(CmsCacheService) private readonly cache: CmsCacheService,
  ) {}

  private get locales() {
    return this.registry.helpers.locales
  }

  private async pageOrThrow(pageId: string): Promise<CmsPageRow> {
    const page = await this.prisma.cmsPage.findUnique({ where: { id: pageId } })
    if (!page) throw cmsError('CMS_PAGE_NOT_FOUND')
    return page
  }

  private async blockOrThrow(id: string): Promise<CmsBlockRow> {
    const block = await this.prisma.cmsBlock.findUnique({ where: { id } })
    if (!block) throw cmsError('CMS_BLOCK_NOT_FOUND')
    return block
  }

  private async assertKeyFree(pageId: string, blockKey: string, exceptId?: string) {
    const existing = await this.prisma.cmsBlock.findFirst({ where: { pageId, blockKey } })
    if (existing && existing.id !== exceptId) throw cmsError('CMS_BLOCK_KEY_TAKEN')
  }

  async create(pageId: string, raw: CreateBlockBody, actor: CmsActor): Promise<CmsBlockDto> {
    const input = parseInput(this.registry.inputs.createBlock, raw)
    const page = await this.pageOrThrow(pageId)
    this.registry.assertBlockType(input.blockType)
    this.registry.assertIcon(input.icon)
    await this.assertKeyFree(pageId, input.blockKey)

    const last = await this.prisma.cmsBlock.findFirst({ where: { pageId }, orderBy: { displayOrder: 'desc' } })
    const data = {
      pageId,
      blockKey: input.blockKey,
      blockType: input.blockType,
      label: serializeLocalizedText(input.label, this.locales),
      icon: input.icon ?? null,
      groupKeys: input.groupKeys ?? [],
      displayOrder: input.displayOrder ?? (last ? last.displayOrder + 1 : 0),
      isVisible: input.isVisible ?? true,
      isFeatured: input.isFeatured ?? false,
    }
    try {
      const block = await this.prisma.$transaction(async (tx) => {
        const created = await tx.cmsBlock.create({ data })
        await this.audit.record(tx, {
          actorId: actor.id,
          entityType: 'block',
          entityId: created.id,
          action: 'create',
          diff: computeDiff({}, { blockKey: data.blockKey, blockType: data.blockType }),
        })
        return created
      })
      await this.cache.invalidatePages(page.slug)
      return toBlockDto(block, this.locales, [])
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw cmsError('CMS_BLOCK_KEY_TAKEN')
      throw error
    }
  }

  async update(id: string, raw: UpdateBlockBody, actor: CmsActor): Promise<CmsBlockDto> {
    const input = parseInput(this.registry.inputs.updateBlock, raw)
    const block = await this.blockOrThrow(id)
    const page = await this.pageOrThrow(block.pageId)
    if (input.blockKey && input.blockKey !== block.blockKey) await this.assertKeyFree(block.pageId, input.blockKey, id)
    if (input.icon !== undefined) this.registry.assertIcon(input.icon)

    const next: Partial<CmsBlockRow> = {}
    if (input.blockKey !== undefined) next.blockKey = input.blockKey
    if (input.label !== undefined) next.label = serializeLocalizedText(input.label, this.locales)
    if (input.icon !== undefined) next.icon = input.icon ?? null
    if (input.groupKeys !== undefined) next.groupKeys = input.groupKeys
    if (input.isVisible !== undefined) next.isVisible = input.isVisible
    if (input.isFeatured !== undefined) next.isFeatured = input.isFeatured

    const before = Object.fromEntries(Object.keys(next).map((k) => [k, block[k as keyof CmsBlockRow]]))
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const row = await tx.cmsBlock.update({ where: { id }, data: next })
        await this.audit.record(tx, {
          actorId: actor.id,
          entityType: 'block',
          entityId: id,
          action: 'update',
          diff: computeDiff(before, next as Record<string, unknown>),
        })
        return row
      })
      await this.cache.invalidatePages(page.slug)
      const contents = await this.prisma.cmsContent.findMany({ where: { blockId: id }, orderBy: { displayOrder: 'asc' } })
      return toBlockDto(updated, this.locales, contents)
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw cmsError('CMS_BLOCK_KEY_TAKEN')
      throw error
    }
  }

  async remove(id: string, actor: CmsActor): Promise<CmsDeletedDto> {
    const block = await this.blockOrThrow(id)
    const page = await this.pageOrThrow(block.pageId)
    await this.prisma.$transaction(async (tx) => {
      await tx.cmsBlock.delete({ where: { id } })
      await this.audit.record(tx, {
        actorId: actor.id,
        entityType: 'block',
        entityId: id,
        action: 'delete',
        diff: computeDiff({ blockKey: block.blockKey, label: parseLocalizedText(block.label, this.locales) }, {}),
      })
    })
    await this.cache.invalidatePages(page.slug)
    return { id }
  }

  async reorder(pageId: string, order: string[], actor: CmsActor): Promise<CmsReorderResultDto> {
    const page = await this.pageOrThrow(pageId)
    const blocks = await this.prisma.cmsBlock.findMany({ where: { pageId } })
    assertSameIds(
      blocks.map((b) => b.id),
      order,
    )
    await this.prisma.$transaction(async (tx) => {
      for (const [displayOrder, id] of order.entries()) {
        await tx.cmsBlock.update({ where: { id }, data: { displayOrder } })
      }
      await this.audit.record(tx, {
        actorId: actor.id,
        entityType: 'page',
        entityId: pageId,
        action: 'reorder',
        diff: { before: { blocks: [...blocks].sort((a, b) => a.displayOrder - b.displayOrder).map((b) => b.id) }, after: { blocks: order } },
      })
    })
    await this.cache.invalidatePages(page.slug)
    return { items: order.map((id, displayOrder) => ({ id, displayOrder })) }
  }
}
