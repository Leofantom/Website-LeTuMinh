import type { PublicCmsPage } from '@mini-cms/contracts'
import { CmsApiError } from './errors'

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

export interface CmsClientOptions {
  /** e.g. `https://api.example.com/api/v1` (including the backend routePrefix). */
  baseUrl: string
  fetch?: FetchLike
  headers?: Record<string, string>
  /** Whether the backend uses the response envelope (default true). */
  envelope?: boolean
}

export interface CmsClient {
  /** Published page; 404 → `null`. */
  getPage(slug: string): Promise<PublicCmsPage | null>
  /** Page preview via a preview token. */
  getPreview(slug: string, token: string): Promise<PublicCmsPage>
}

interface ErrorBody {
  error?: { code?: string; message?: string; details?: unknown }
  code?: string
  message?: string
  details?: unknown
}

export const createCmsClient = (options: CmsClientOptions): CmsClient => {
  const base = options.baseUrl.replace(/\/+$/, '')
  const doFetch: FetchLike = options.fetch ?? ((input, init) => globalThis.fetch(input, init))
  const envelope = options.envelope ?? true

  const request = async <T>(path: string): Promise<T> => {
    const res = await doFetch(`${base}${path}`, {
      method: 'GET',
      headers: { Accept: 'application/json', ...options.headers },
    })
    let body: unknown
    try {
      body = await res.json()
    } catch {
      throw new CmsApiError(res.status, 'CMS_NETWORK_ERROR', `Phản hồi không hợp lệ (HTTP ${res.status})`)
    }
    if (res.ok) return (envelope ? (body as { data: T }).data : body) as T
    const err = body as ErrorBody
    const detail = err.error ?? err
    throw new CmsApiError(res.status, detail.code ?? 'CMS_HTTP_ERROR', detail.message ?? `HTTP ${res.status}`, detail.details)
  }

  return {
    async getPage(slug) {
      try {
        return await request<PublicCmsPage>(`/cms/pages/${encodeURIComponent(slug)}`)
      } catch (error) {
        if (error instanceof CmsApiError && error.status === 404) return null
        throw error
      }
    },
    getPreview(slug, token) {
      return request<PublicCmsPage>(`/cms/pages/${encodeURIComponent(slug)}/preview?token=${encodeURIComponent(token)}`)
    },
  }
}
