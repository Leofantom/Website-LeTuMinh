import { Inject, Injectable } from '@nestjs/common'
import {
  serializeLocalizedText,
  type CmsDeletedDto,
  type CmsInputSchemas,
  type CmsPageDto,
  type CmsPageSummaryDto,
  type LocalizedText,
} from '@mini-cms/contracts'
import type { z } from 'zod'
import type { CmsActor } from '../adapters/auth'
import type { CmsStorageAdapter } from '../adapters/storage'
import { AuditLogService } from '../audit/audit-log.service'
import { computeDiff } from '../audit/diff'
import { CmsCacheService } from '../cache/cms-cache.service'
import type { ResolvedCmsOptions } from '../config/options'
import { cmsError } from '../errors/cms-http.exception'
import { paginate, type CmsPaginated } from '../http/paginated'
import { parseInput } from '../http/parse-input'
import { isPrismaError, type CmsBlockWithContents, type CmsPageRow, type CmsPrismaClient } from '../prisma/types'
import { CmsRegistryService } from '../registry/registry.service'
import { CMS_OPTIONS, CMS_PRISMA, CMS_STORAGE } from '../tokens'
import { toPageDto, toPageSummaryDto } from './page.mapper'
import { nextPageStatus, type CmsPageTransition } from './page-state'
import { slugify, uniqueSlug } from './slug'

export type CreatePageBody = z.input<CmsInputSchemas['createPage']>
export type UpdatePageBody = z.input<CmsInputSchemas['updatePage']>

const TREE_INCLUDE = {
  blocks: { orderBy: { displayOrder: 'asc' }, include: { contents: { orderBy: { displayOrder: 'asc' } } } },
}

@Injectable()
export class PagesService {
  constructor(
    @Inject(CMS_PRISMA) private readonly prisma: CmsPrismaClient,
    @Inject(CMS_OPTIONS) private readonly options: ResolvedCmsOptions,
    @Inject(CmsRegistryService) private readonly registry: CmsRegistryService,
    @Inject(AuditLogService) private readonly audit: AuditLogService,
    @Inject(CmsCacheService) private readonly cache: CmsCacheService,
    @Inject(CMS_STORAGE) private readonly storage: CmsStorageAdapter,
  ) {}

  private get locales() {
    return this.options.locales
  }

  private serialize(value: LocalizedText) {
    return serializeLocalizedText(value, this.locales)
  }

  private assertDynamicMode() {
    if (this.options.pageMode === 'fixed') throw cmsError('CMS_PAGE_FIXED')
  }

  async findRowOrThrow(id: string): Promise<CmsPageRow> {
    const page = await this.prisma.cmsPage.findUnique({ where: { id } })
    if (!page) throw cmsError('CMS_PAGE_NOT_FOUND')
    return page
  }

  private async isSlugTaken(slug: string, exceptId?: string) {
    const existing = await this.prisma.cmsPage.findUnique({ where: { slug } })
    return Boolean(existing && existing.id !== exceptId)
  }

  async list(rawQuery: unknown): Promise<CmsPaginated<CmsPageSummaryDto>> {
    const query = parseInput(this.registry.inputs.listPagesQuery, rawQuery)
    const where: Record<string, unknown> = {}
    if (query.status) where.status = query.status
    if (query.search) {
      where.OR = [
        { slug: { contains: query.search, mode: 'insensitive' } },
        { title: { contains: query.search, mode: 'insensitive' } },
      ]
    }
    const [total, rows] = await Promise.all([
      this.prisma.cmsPage.count({ where }),
      this.prisma.cmsPage.findMany<CmsPageRow & { _count: { blocks: number } }>({
        where,
        include: { _count: { select: { blocks: true } } },
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ])
    return paginate(
      rows.map((r) => toPageSummaryDto(r, this.locales)),
      total,
      query.page,
      query.limit,
    )
  }

  async getDetail(id: string): Promise<CmsPageDto> {
    const page = await this.prisma.cmsPage.findUnique<CmsPageRow & { blocks: CmsBlockWithContents[] }>({
      where: { id },
      include: TREE_INCLUDE,
    })
    if (!page) throw cmsError('CMS_PAGE_NOT_FOUND')
    return toPageDto(page, this.locales, page.blocks, await this.previewUrl(page.ogImageKey))
  }

  private async previewUrl(key: string | null): Promise<string | null> {
    if (!key) return null
    try {
      return await this.storage.createReadUrl(key, this.options.media.readUrlTtlSeconds)
    } catch {
      return null
    }
  }

  async create(raw: CreatePageBody, actor: CmsActor): Promise<CmsPageDto> {
    this.assertDynamicMode()
    const input = parseInput(this.registry.inputs.createPage, raw)
    let slug: string
    if (input.slug) {
      if (await this.isSlugTaken(input.slug)) throw cmsError('CMS_SLUG_TAKEN')
      slug = input.slug
    } else {
      slug = await uniqueSlug(slugify(input.title[this.options.defaultLocale] ?? ''), (s) => this.isSlugTaken(s))
    }

    const data = {
      slug,
      title: this.serialize(input.title),
      metaDescription: input.metaDescription ? this.serialize(input.metaDescription) : null,
      ogImageKey: input.ogImageKey ?? null,
      createdBy: actor.id,
      updatedBy: actor.id,
    }
    try {
      const page = await this.prisma.$transaction(async (tx) => {
        const created = await tx.cmsPage.create({ data })
        await this.audit.record(tx, {
          actorId: actor.id,
          entityType: 'page',
          entityId: created.id,
          action: 'create',
          diff: computeDiff({}, { slug, title: input.title }),
        })
        return created
      })
      return toPageDto(page, this.locales, [], await this.previewUrl(page.ogImageKey))
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw cmsError('CMS_SLUG_TAKEN')
      throw error
    }
  }

  async update(id: string, raw: UpdatePageBody, actor: CmsActor): Promise<CmsPageDto> {
    const input = parseInput(this.registry.inputs.updatePage, raw)
    const page = await this.findRowOrThrow(id)
    const slugChanged = input.slug !== undefined && input.slug !== page.slug
    if (slugChanged && this.options.pageMode === 'fixed') throw cmsError('CMS_PAGE_FIXED')
    if (slugChanged && (await this.isSlugTaken(input.slug as string, id))) throw cmsError('CMS_SLUG_TAKEN')

    const data: Record<string, unknown> = { updatedBy: actor.id }
    const before: Record<string, unknown> = {}
    const after: Record<string, unknown> = {}
    const track = (field: string, prev: unknown, next: unknown, stored: unknown) => {
      data[field] = stored
      before[field] = prev
      after[field] = next
    }
    if (slugChanged) track('slug', page.slug, input.slug, input.slug)
    if (input.title) track('title', page.title, this.serialize(input.title), this.serialize(input.title))
    if (input.metaDescription !== undefined) {
      const stored = input.metaDescription ? this.serialize(input.metaDescription) : null
      track('metaDescription', page.metaDescription, stored, stored)
    }
    if (input.ogImageKey !== undefined) track('ogImageKey', page.ogImageKey, input.ogImageKey, input.ogImageKey)

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.cmsPage.update({ where: { id }, data })
        await this.audit.record(tx, {
          actorId: actor.id,
          entityType: 'page',
          entityId: id,
          action: 'update',
          diff: computeDiff(before, after),
        })
      })
    } catch (error) {
      if (isPrismaError(error, 'P2002')) throw cmsError('CMS_SLUG_TAKEN')
      throw error
    }
    await this.cache.invalidatePages(page.slug, (input.slug as string | undefined) ?? page.slug)
    return this.getDetail(id)
  }

  async remove(id: string, actor: CmsActor): Promise<CmsDeletedDto> {
    this.assertDynamicMode()
    const page = await this.findRowOrThrow(id)
    if (page.status === 'published') throw cmsError('CMS_PAGE_MUST_UNPUBLISH_FIRST')
    await this.prisma.$transaction(async (tx) => {
      await tx.cmsPage.delete({ where: { id } })
      await this.audit.record(tx, {
        actorId: actor.id,
        entityType: 'page',
        entityId: id,
        action: 'delete',
        diff: computeDiff({ slug: page.slug, title: page.title }, {}),
      })
    })
    await this.cache.invalidatePages(page.slug)
    return { id }
  }

  async transition(id: string, action: CmsPageTransition, actor: CmsActor): Promise<CmsPageDto> {
    const page = await this.findRowOrThrow(id)
    const status = nextPageStatus(page.status, action)
    await this.prisma.$transaction(async (tx) => {
      await tx.cmsPage.update({ where: { id }, data: { status, updatedBy: actor.id } })
      await this.audit.record(tx, {
        actorId: actor.id,
        entityType: 'page',
        entityId: id,
        action,
        diff: computeDiff({ status: page.status }, { status }),
      })
    })
    await this.cache.invalidatePages(page.slug)
    return this.getDetail(id)
  }
}
