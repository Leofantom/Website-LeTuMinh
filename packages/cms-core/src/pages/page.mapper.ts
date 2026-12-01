import {
  parseLocalizedText,
  type CmsBlockDto,
  type CmsContentDto,
  type CmsPageDto,
  type CmsPageStatus,
  type CmsPageSummaryDto,
} from '@mini-cms/contracts'
import type { CmsBlockRow, CmsContentRow, CmsPageRow } from '../prisma/types'

const iso = (d: Date) => new Date(d).toISOString()

export const toContentDto = (row: CmsContentRow): CmsContentDto => ({
  id: row.id,
  blockId: row.blockId,
  contentType: row.contentType,
  content: (row.content ?? {}) as Record<string, unknown>,
  displayOrder: row.displayOrder,
  createdAt: iso(row.createdAt),
  updatedAt: iso(row.updatedAt),
})

export const toBlockDto = (row: CmsBlockRow, locales: readonly string[], contents: CmsContentRow[] = []): CmsBlockDto => ({
  id: row.id,
  pageId: row.pageId,
  blockKey: row.blockKey,
  blockType: row.blockType,
  label: parseLocalizedText(row.label, locales),
  icon: row.icon,
  groupKeys: row.groupKeys,
  displayOrder: row.displayOrder,
  isVisible: row.isVisible,
  isFeatured: row.isFeatured,
  createdAt: iso(row.createdAt),
  updatedAt: iso(row.updatedAt),
  contents: contents.map(toContentDto),
})

export const toPageDto = (
  row: CmsPageRow,
  locales: readonly string[],
  blocks: (CmsBlockRow & { contents?: CmsContentRow[] })[],
  ogImagePreviewUrl: string | null,
): CmsPageDto => ({
  id: row.id,
  slug: row.slug,
  title: parseLocalizedText(row.title, locales),
  metaDescription: row.metaDescription ? parseLocalizedText(row.metaDescription, locales) : null,
  ogImageKey: row.ogImageKey,
  ogImagePreviewUrl,
  status: row.status as CmsPageStatus,
  createdAt: iso(row.createdAt),
  updatedAt: iso(row.updatedAt),
  createdBy: row.createdBy,
  updatedBy: row.updatedBy,
  blocks: blocks.map((b) => toBlockDto(b, locales, b.contents ?? [])),
})

export const toPageSummaryDto = (
  row: CmsPageRow & { _count?: { blocks: number } },
  locales: readonly string[],
): CmsPageSummaryDto => ({
  id: row.id,
  slug: row.slug,
  title: parseLocalizedText(row.title, locales),
  status: row.status as CmsPageStatus,
  updatedAt: iso(row.updatedAt),
  updatedBy: row.updatedBy,
  blockCount: row._count?.blocks ?? 0,
})
