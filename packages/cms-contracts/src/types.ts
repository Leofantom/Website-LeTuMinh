import type { LocalizedText } from './locale'

export const CMS_PAGE_STATUSES = ['draft', 'published', 'archived'] as const
export type CmsPageStatus = (typeof CMS_PAGE_STATUSES)[number]

export const CMS_AUDIT_ACTIONS = ['create', 'update', 'delete', 'publish', 'unpublish', 'archive', 'reorder'] as const
export type CmsAuditAction = (typeof CMS_AUDIT_ACTIONS)[number]

export type CmsEntityType = 'page' | 'block' | 'content'
export type CmsPageMode = 'fixed' | 'dynamic'
export type CmsMediaFit = 'cover' | 'contain' | 'inside'

export interface CmsMediaPresetConfig {
  width: number
  height: number
  fit: CmsMediaFit
}

// ───────────── Admin DTO ─────────────

export interface CmsContentDto {
  id: string
  blockId: string
  contentType: string
  content: Record<string, unknown>
  displayOrder: number
  createdAt: string
  updatedAt: string
}

export interface CmsBlockDto {
  id: string
  pageId: string
  blockKey: string
  blockType: string
  label: LocalizedText
  icon: string | null
  groupKeys: string[]
  displayOrder: number
  isVisible: boolean
  isFeatured: boolean
  createdAt: string
  updatedAt: string
  contents: CmsContentDto[]
}

export interface CmsPageSummaryDto {
  id: string
  slug: string
  title: LocalizedText
  status: CmsPageStatus
  updatedAt: string
  updatedBy: string
  blockCount: number
}

export interface CmsPageDto {
  id: string
  slug: string
  title: LocalizedText
  metaDescription: LocalizedText | null
  ogImageKey: string | null
  ogImagePreviewUrl: string | null
  status: CmsPageStatus
  createdAt: string
  updatedAt: string
  createdBy: string
  updatedBy: string
  blocks: CmsBlockDto[]
}

export interface CmsAuditLogDto {
  id: string
  actorId: string
  actorName?: string
  entityType: CmsEntityType
  entityId: string
  action: CmsAuditAction
  diff: { before?: Record<string, unknown>; after?: Record<string, unknown> } | null
  createdAt: string
}

export interface CmsDeletedDto {
  id: string
}

export interface CmsReorderResultDto {
  items: { id: string; displayOrder: number }[]
}

export interface CmsPreviewTokenDto {
  token: string
  expiresIn: number
  previewPath: string
}

export interface CmsPresignMediaDto {
  objectKey: string
  uploadUrl: string
  expiresIn: number
  headers: Record<string, string>
}

export interface CmsConfirmMediaDto {
  objectKey: string
  width?: number
  height?: number
}

export interface CmsMediaPreviewUrlDto {
  url: string
  expiresIn: number
}

export interface CmsRegistryBlockTypeDto {
  type: string
  label: LocalizedText
  allowedContentTypes: string[]
  maxContents?: number
}

export interface CmsRegistryContentTypeDto {
  type: string
  label: LocalizedText
  htmlFields: string[]
  mediaFields: string[]
  fieldLabels: Record<string, LocalizedText>
  jsonSchema: Record<string, unknown>
}

export interface CmsRegistryDto {
  locales: string[]
  defaultLocale: string
  pageMode: CmsPageMode
  fixedSlugs: string[]
  iconKeys: string[] | null
  mediaPresets: Record<string, CmsMediaPresetConfig>
  blockTypes: CmsRegistryBlockTypeDto[]
  contentTypes: CmsRegistryContentTypeDto[]
}

// ───────────── Public DTO (same shape as Musica PublicCmsPage) ─────────────

export interface PublicCmsContent {
  contentType: string
  content: Record<string, unknown>
}

export interface PublicCmsBlock {
  blockKey: string
  blockType: string
  label: LocalizedText
  icon: string | null
  groupKeys: string[]
  isFeatured: boolean
  contents: PublicCmsContent[]
}

export interface PublicCmsPage {
  slug: string
  title: LocalizedText
  metaDescription: LocalizedText | null
  ogImageUrl: string | null
  blocks: PublicCmsBlock[]
}

// ───────────── Envelope (same as @musica/contracts) ─────────────

export interface PaginationMeta {
  pagination: {
    page: number
    pageSize: number
    totalItems: number
    totalPages: number
    hasNextPage: boolean
    hasPrevPage: boolean
  }
}

export interface ListData<TItem> {
  items: TItem[]
}

export interface ApiSuccessResponse<TData, TMeta = undefined> {
  success: true
  statusCode: number
  data: TData
  meta?: TMeta
  requestId: string
  timestamp: string
}

export interface ApiErrorResponse {
  success: false
  statusCode: number
  error: { code: string; message: string; details?: unknown }
  requestId: string
  timestamp: string
}
