import type {
  CmsAuditLogDto,
  CmsBlockDto,
  CmsConfirmMediaDto,
  CmsContentDto,
  CmsDeletedDto,
  CmsMediaPreviewUrlDto,
  CmsPageDto,
  CmsPageStatus,
  CmsPageSummaryDto,
  CmsPresignMediaDto,
  CmsPreviewTokenDto,
  CmsRegistryDto,
  CmsReorderResultDto,
  LocalizedText,
  PaginationMeta,
} from '@mini-cms/contracts'

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export class CmsAdminApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = 'CmsAdminApiError'
  }
}

export interface Paged<T> {
  items: T[]
  pagination: PaginationMeta['pagination']
}

export type LocalizedInput = string | Partial<LocalizedText>
export type PageTransition = 'publish' | 'unpublish' | 'archive'

export interface PageBody {
  title?: LocalizedInput
  slug?: string
  metaDescription?: LocalizedInput | null
  ogImageKey?: string | null
}

export interface BlockBody {
  blockKey?: string
  blockType?: string
  label?: LocalizedInput
  icon?: string | null
  groupKeys?: string[]
  displayOrder?: number
  isVisible?: boolean
  isFeatured?: boolean
}

export interface ListPagesQuery {
  page?: number
  limit?: number
  status?: CmsPageStatus | '' | undefined
  search?: string | undefined
}

export interface CmsAdminApi {
  registry(): Promise<CmsRegistryDto>
  listPages(query?: ListPagesQuery): Promise<Paged<CmsPageSummaryDto>>
  getPage(id: string): Promise<CmsPageDto>
  createPage(body: PageBody & { title: LocalizedInput }): Promise<CmsPageDto>
  updatePage(id: string, body: PageBody): Promise<CmsPageDto>
  deletePage(id: string): Promise<CmsDeletedDto>
  transitionPage(id: string, action: PageTransition): Promise<CmsPageDto>
  previewToken(id: string): Promise<CmsPreviewTokenDto>
  auditLogs(pageId: string, query?: { page?: number; limit?: number }): Promise<Paged<CmsAuditLogDto>>
  createBlock(pageId: string, body: BlockBody & { blockKey: string; blockType: string; label: LocalizedInput }): Promise<CmsBlockDto>
  updateBlock(id: string, body: BlockBody): Promise<CmsBlockDto>
  deleteBlock(id: string): Promise<CmsDeletedDto>
  reorderBlocks(pageId: string, order: string[]): Promise<CmsReorderResultDto>
  createContent(blockId: string, body: { contentType: string; content: Record<string, unknown>; displayOrder?: number }): Promise<CmsContentDto>
  updateContent(id: string, content: Record<string, unknown>): Promise<CmsContentDto>
  deleteContent(id: string): Promise<CmsDeletedDto>
  reorderContents(blockId: string, order: string[]): Promise<CmsReorderResultDto>
  presign(body: { fileName: string; contentType: string; preset: string }): Promise<CmsPresignMediaDto>
  confirm(body: { objectKey: string; preset: string }): Promise<CmsConfirmMediaDto>
  previewUrl(objectKey: string): Promise<CmsMediaPreviewUrlDto>
  /** presign → PUT the file to storage → confirm (resize). */
  uploadImage(file: File, preset: string): Promise<CmsConfirmMediaDto>
}

export interface CmsAdminApiOptions {
  /** e.g. `/api/v1` (including the backend routePrefix). */
  apiBaseUrl: string
  /** Fetch used for CMS API calls — the host attaches auth (cookie/Bearer) here. */
  fetcher?: FetchLike
  /** Fetch used to PUT files to presigned URLs — must NOT send the host auth headers. */
  uploadFetcher?: FetchLike
}

const query = (params: Record<string, string | number | undefined | null>) => {
  const search = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') search.set(k, String(v))
  const s = search.toString()
  return s ? `?${s}` : ''
}

export const createCmsAdminApi = (options: CmsAdminApiOptions): CmsAdminApi => {
  const base = options.apiBaseUrl.replace(/\/+$/, '')
  const fetcher: FetchLike = options.fetcher ?? ((url, init) => globalThis.fetch(url, { credentials: 'include', ...init }))
  const uploadFetcher: FetchLike = options.uploadFetcher ?? ((url, init) => globalThis.fetch(url, init))

  const call = async <T>(method: string, path: string, body?: unknown, withMeta = false): Promise<T> => {
    const init: RequestInit = { method, headers: { Accept: 'application/json' } }
    if (body !== undefined) {
      init.headers = { ...(init.headers as Record<string, string>), 'Content-Type': 'application/json' }
      init.body = JSON.stringify(body)
    }
    const res = await fetcher(`${base}${path}`, init)
    let json: { data?: unknown; meta?: { pagination?: unknown }; error?: { code?: string; message?: string; details?: unknown } }
    try {
      json = await res.json()
    } catch {
      throw new CmsAdminApiError(res.status, 'CMS_NETWORK_ERROR', `Không đọc được phản hồi máy chủ (HTTP ${res.status})`)
    }
    if (!res.ok) {
      throw new CmsAdminApiError(res.status, json.error?.code ?? 'CMS_HTTP_ERROR', json.error?.message ?? `HTTP ${res.status}`, json.error?.details)
    }
    if (withMeta) return { items: (json.data as { items: unknown[] }).items, pagination: json.meta?.pagination } as T
    return json.data as T
  }

  const api: CmsAdminApi = {
    registry: () => call('GET', '/admin/cms/registry'),
    listPages: (q = {}) => call('GET', `/admin/cms/pages${query({ page: q.page, limit: q.limit, status: q.status, search: q.search })}`, undefined, true),
    getPage: (id) => call('GET', `/admin/cms/pages/${id}`),
    createPage: (body) => call('POST', '/admin/cms/pages', body),
    updatePage: (id, body) => call('PATCH', `/admin/cms/pages/${id}`, body),
    deletePage: (id) => call('DELETE', `/admin/cms/pages/${id}`),
    transitionPage: (id, action) => call('POST', `/admin/cms/pages/${id}/${action}`),
    previewToken: (id) => call('POST', `/admin/cms/pages/${id}/preview-token`),
    auditLogs: (pageId, q = {}) => call('GET', `/admin/cms/pages/${pageId}/audit-logs${query({ page: q.page, limit: q.limit })}`, undefined, true),
    createBlock: (pageId, body) => call('POST', `/admin/cms/pages/${pageId}/blocks`, body),
    updateBlock: (id, body) => call('PATCH', `/admin/cms/blocks/${id}`, body),
    deleteBlock: (id) => call('DELETE', `/admin/cms/blocks/${id}`),
    reorderBlocks: (pageId, order) => call('PUT', `/admin/cms/pages/${pageId}/blocks/reorder`, { order }),
    createContent: (blockId, body) => call('POST', `/admin/cms/blocks/${blockId}/contents`, body),
    updateContent: (id, content) => call('PATCH', `/admin/cms/contents/${id}`, { content }),
    deleteContent: (id) => call('DELETE', `/admin/cms/contents/${id}`),
    reorderContents: (blockId, order) => call('PUT', `/admin/cms/blocks/${blockId}/contents/reorder`, { order }),
    presign: (body) => call('POST', '/admin/cms/media/presign', body),
    confirm: (body) => call('POST', '/admin/cms/media/confirm', body),
    previewUrl: (objectKey) => call('GET', `/admin/cms/media/preview-url${query({ objectKey })}`),
    async uploadImage(file, preset) {
      const presigned = await api.presign({ fileName: file.name || 'image', contentType: file.type, preset })
      const res = await uploadFetcher(presigned.uploadUrl, { method: 'PUT', body: file, headers: presigned.headers })
      if (!res.ok) throw new CmsAdminApiError(res.status, 'CMS_MEDIA_UPLOAD_FAILED', `Tải file lên thất bại (HTTP ${res.status})`)
      return api.confirm({ objectKey: presigned.objectKey, preset })
    },
  }
  return api
}
