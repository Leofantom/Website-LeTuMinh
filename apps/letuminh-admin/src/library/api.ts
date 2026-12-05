import { apiFetch } from '../session'

export type Kind = 'poem' | 'article' | 'song'
export type Status = 'draft' | 'published'
export type SlurMode = 'auto' | 'noslur' | 'slur2'

export const KIND: Record<Kind, { path: string; many: string; one: string; category: string; categories: string; site: string }> = {
  poem: { path: 'tho', many: 'Thơ', one: 'bài thơ', category: 'Tập thơ', categories: 'Tập thơ', site: '/tho' },
  article: { path: 'bai-viet', many: 'Bài viết', one: 'bài viết', category: 'Chuyên mục', categories: 'Chuyên mục', site: '/bai-viet' },
  song: { path: 'nhac', many: 'Nhạc', one: 'bài hát', category: 'Nhóm', categories: 'Nhóm bài hát', site: '/nhac' },
}
export const kindFromPath = (path: string): Kind | null => (Object.keys(KIND) as Kind[]).find((k) => KIND[k].path === path) ?? null

export interface Category {
  id: string
  slug: string
  title: string
  description: string
  isVisible: boolean
  displayOrder: number
  total: number
  published: number
}

export interface EntrySummary {
  id: string
  kind: Kind
  slug: string
  title: string
  status: Status
  categoryId: string
  categoryTitle: string
  displayOrder: number
  date: string | null
  updatedAt: string
  publishedAt: string | null
  coverUrl: string | null
  excerptOnly: boolean
  original: string | null
  verses: number
  hasVideo: boolean
  hasScore?: boolean
}

export interface ArticleData {
  author: string | null
  sourceName: string | null
  sourceUrl: string | null
  excerpt: string | null
  excerptOnly: boolean
  coverKey: string | null
}
export interface SongData {
  original: string | null
  composer: string | null
  credit: string | null
  page: number | null
  note: string | null
  video: string | null
  tempo: number | null
  lyrics: { verses: string[]; slurMode: SlurMode }
}

export interface EntryDetail {
  id: string
  kind: Kind
  slug: string
  title: string
  status: Status
  categoryId: string
  date: string | null
  body: string
  data: Record<string, unknown>
  coverUrl: string | null
  hasScore: boolean
  publishedAt: string | null
  updatedAt: string
  createdAt: string
}

export interface EntryInput {
  title: string
  slug: string
  categoryId: string
  date: string | null
  body: string
  data: Record<string, unknown>
  scoreBase?: string | null
}

export interface Revision {
  id: string
  createdAt: string
  title: string
  status: string
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly field?: string,
    readonly body?: Record<string, unknown>,
  ) {
    super(message)
  }
}

const call = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  let res: Response
  try {
    res = await apiFetch(`/api/library${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.', 0)
  }
  if (res.status === 204) return null as T
  const text = await res.text()
  const json = text ? (JSON.parse(text) as Record<string, unknown>) : null
  if (!res.ok) {
    const message = typeof json?.message === 'string' ? json.message : Array.isArray(json?.message) ? String(json.message[0]) : 'Có lỗi xảy ra, vui lòng thử lại.'
    throw new ApiError(message, res.status, typeof json?.field === 'string' ? json.field : undefined, json ?? undefined)
  }
  return json as T
}

export const library = {
  overview: () =>
    call<{ counts: Record<Kind, { published: number; draft: number; categories: number }>; recent: EntrySummary[] }>('GET', '/overview'),
  section: (kind: Kind) => call<{ title: string; intro: string }>('GET', `/${kind}/section`),
  saveSection: (kind: Kind, body: { title: string; intro: string }) => call<{ title: string; intro: string }>('PUT', `/${kind}/section`, body),
  categories: (kind: Kind) => call<Category[]>('GET', `/${kind}/categories`),
  createCategory: (kind: Kind, body: Partial<Category>) => call<Category>('POST', `/${kind}/categories`, body),
  updateCategory: (id: string, body: Partial<Category>) => call<Category>('PATCH', `/categories/${id}`, body),
  deleteCategory: (id: string, moveTo?: string) => call<{ moved: number }>('DELETE', `/categories/${id}${moveTo ? `?moveTo=${moveTo}` : ''}`),
  reorderCategories: (kind: Kind, ids: string[]) => call<Category[]>('PUT', `/${kind}/categories/order`, { ids }),
  list: (kind: Kind, query: { category?: string; status?: Status; q?: string; page?: number; limit?: number }) => {
    const params = new URLSearchParams()
    for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '') params.set(k, String(v))
    return call<{ items: EntrySummary[]; total: number; page: number; limit: number }>('GET', `/${kind}/entries?${params}`)
  },
  reorder: (kind: Kind, ids: string[]) => call<{ ok: true }>('PUT', `/${kind}/entries/order`, { ids }),
  get: (id: string) => call<EntryDetail>('GET', `/entries/${id}`),
  scoreBase: async (id: string) => {
    const res = await apiFetch(`/api/library/entries/${id}/score-base`)
    if (res.status === 204) return null
    if (!res.ok) throw new ApiError('Không tải được bản nhạc gốc.', res.status)
    return res.text()
  },
  create: (kind: Kind, body: EntryInput, publish: boolean) => call<EntryDetail>('POST', `/${kind}/entries${publish ? '?publish=1' : ''}`, body),
  update: (id: string, body: EntryInput) => call<EntryDetail>('PUT', `/entries/${id}`, body),
  publish: (id: string) => call<EntryDetail>('POST', `/entries/${id}/publish`),
  unpublish: (id: string) => call<EntryDetail>('POST', `/entries/${id}/unpublish`),
  remove: (id: string) => call<{ deleted: true }>('DELETE', `/entries/${id}`),
  revisions: (id: string) => call<Revision[]>('GET', `/entries/${id}/revisions`),
  restore: (id: string, rev: string) => call<EntryDetail>('POST', `/entries/${id}/revisions/${rev}/restore`),
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi xảy ra, vui lòng thử lại.')

/** "2024-11-26" → "26/11/2024" */
export const showDate = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '')
export const showTime = (iso: string) => {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}
