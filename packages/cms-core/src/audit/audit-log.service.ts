import { Inject, Injectable, Logger } from '@nestjs/common'
import type { CmsAuditAction, CmsAuditLogDto, CmsEntityType } from '@mini-cms/contracts'
import type { CmsAuthAdapter } from '../adapters/auth'
import type { ResolvedCmsOptions } from '../config/options'
import { paginate, type CmsPaginated } from '../http/paginated'
import { parseInput } from '../http/parse-input'
import type { CmsAuditLogRow, CmsPrismaClient, CmsPrismaTx } from '../prisma/types'
import { createCmsInputSchemas, createLocaleHelpers } from '@mini-cms/contracts'
import { CMS_AUTH, CMS_OPTIONS, CMS_PRISMA } from '../tokens'
import type { CmsDiff } from './diff'

export interface AuditEntry {
  actorId: string
  entityType: CmsEntityType
  entityId: string
  action: CmsAuditAction
  diff?: CmsDiff | null
}

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger('MiniCmsAudit')
  private readonly querySchema

  constructor(
    @Inject(CMS_PRISMA) private readonly prisma: CmsPrismaClient,
    @Inject(CMS_AUTH) private readonly auth: CmsAuthAdapter,
    @Inject(CMS_OPTIONS) options: ResolvedCmsOptions,
  ) {
    const helpers = createLocaleHelpers({ locales: options.locales, defaultLocale: options.defaultLocale })
    this.querySchema = createCmsInputSchemas(helpers, { mediaPresets: Object.keys(options.media.presets) }).auditLogQuery
  }

  /** Writes the log in the same transaction as the data change. A null `diff` is omitted (Prisma rejects a null literal for Json?). */
  async record(tx: CmsPrismaTx, entry: AuditEntry): Promise<void> {
    await tx.cmsAuditLog.create({
      data: {
        actorId: entry.actorId,
        entityType: entry.entityType,
        entityId: entry.entityId,
        action: entry.action,
        ...(entry.diff ? { diff: entry.diff } : {}),
      },
    })
  }

  /** Logs of the page and its current blocks/contents, newest first. */
  async listForPage(pageId: string, rawQuery: unknown): Promise<CmsPaginated<CmsAuditLogDto>> {
    const query = parseInput(this.querySchema, rawQuery)
    const blocks = await this.prisma.cmsBlock.findMany({ where: { pageId } })
    const blockIds = blocks.map((b) => b.id)
    const contents = blockIds.length
      ? await this.prisma.cmsContent.findMany({ where: { blockId: { in: blockIds } } })
      : []
    const scopes: Record<CmsEntityType, string[]> = {
      page: [pageId],
      block: blockIds,
      content: contents.map((c) => c.id),
    }
    const OR = (Object.entries(scopes) as [CmsEntityType, string[]][])
      .filter(([type, ids]) => ids.length > 0 && (!query.entityType || query.entityType === type))
      .map(([entityType, ids]) => ({ entityType, entityId: { in: ids } }))
    if (OR.length === 0) return paginate([], 0, query.page, query.limit)

    const where = { OR }
    const [total, rows] = await Promise.all([
      this.prisma.cmsAuditLog.count({ where }),
      this.prisma.cmsAuditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
    ])
    const names = await this.actorNames(rows)
    return paginate(
      rows.map((row) => this.toDto(row, names[row.actorId])),
      total,
      query.page,
      query.limit,
    )
  }

  private async actorNames(rows: CmsAuditLogRow[]): Promise<Record<string, string>> {
    if (!this.auth.resolveActorNames || rows.length === 0) return {}
    try {
      return await this.auth.resolveActorNames([...new Set(rows.map((r) => r.actorId))])
    } catch (error) {
      this.logger.warn(`CMS_AUDIT_ACTOR_NAMES_FAILED error=${(error as Error).message}`)
      return {}
    }
  }

  private toDto(row: CmsAuditLogRow, actorName: string | undefined): CmsAuditLogDto {
    return {
      id: row.id,
      actorId: row.actorId,
      ...(actorName ? { actorName } : {}),
      entityType: row.entityType as CmsEntityType,
      entityId: row.entityId,
      action: row.action as CmsAuditAction,
      diff: (row.diff ?? null) as CmsAuditLogDto['diff'],
      createdAt: new Date(row.createdAt).toISOString(),
    }
  }
}
