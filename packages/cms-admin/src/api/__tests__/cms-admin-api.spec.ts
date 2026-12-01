import { describe, expect, it, vi } from 'vitest'
import { CmsAdminApiError, createCmsAdminApi } from '../cms-admin-api'

const ok = (data: unknown, meta?: unknown, status = 200) =>
  new Response(JSON.stringify({ success: true, statusCode: status, data, ...(meta ? { meta } : {}) }), { status })
const fail = (status: number, code: string, details?: unknown) =>
  new Response(JSON.stringify({ success: false, statusCode: status, error: { code, message: `lỗi ${code}`, details } }), { status })

describe('createCmsAdminApi', () => {
  it('gọi đúng URL/method/body, gửi JSON', async () => {
    const fetcher = vi.fn(async (_url: string, _init?: RequestInit) => ok({ id: 'p1' }, undefined, 201))
    const api = createCmsAdminApi({ apiBaseUrl: '/api/v1/', fetcher })
    await api.createPage({ title: 'A' })
    expect(fetcher).toHaveBeenCalledWith('/api/v1/admin/cms/pages', expect.objectContaining({ method: 'POST', body: '{"title":"A"}' }))
    const init = fetcher.mock.calls[0]![1] as RequestInit
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json')
  })

  it('listPages: query string + tách items/pagination', async () => {
    const pagination = { page: 2, pageSize: 5, totalItems: 6, totalPages: 2, hasNextPage: false, hasPrevPage: true }
    const fetcher = vi.fn(async (_url: string, _init?: RequestInit) => ok({ items: [{ id: 'a' }] }, { pagination }))
    const res = await createCmsAdminApi({ apiBaseUrl: '/api', fetcher }).listPages({ page: 2, limit: 5, search: 'trang chủ', status: undefined })
    expect(fetcher.mock.calls[0]![0]).toBe('/api/admin/cms/pages?page=2&limit=5&search=trang+ch%E1%BB%A7')
    expect(res).toEqual({ items: [{ id: 'a' }], pagination })
  })

  it.each([
    ['transitionPage', (api: ReturnType<typeof createCmsAdminApi>) => api.transitionPage('p', 'archive'), 'POST', '/api/admin/cms/pages/p/archive'],
    ['reorderBlocks', (api: ReturnType<typeof createCmsAdminApi>) => api.reorderBlocks('p', ['a']), 'PUT', '/api/admin/cms/pages/p/blocks/reorder'],
    ['updateContent', (api: ReturnType<typeof createCmsAdminApi>) => api.updateContent('c', { a: 1 }), 'PATCH', '/api/admin/cms/contents/c'],
    ['deleteBlock', (api: ReturnType<typeof createCmsAdminApi>) => api.deleteBlock('b'), 'DELETE', '/api/admin/cms/blocks/b'],
    ['previewUrl', (api: ReturnType<typeof createCmsAdminApi>) => api.previewUrl('cms/a/b.png'), 'GET', '/api/admin/cms/media/preview-url?objectKey=cms%2Fa%2Fb.png'],
  ] as const)('%s', async (_name, call, method, url) => {
    const fetcher = vi.fn(async (_url: string, _init?: RequestInit) => ok({}))
    await call(createCmsAdminApi({ apiBaseUrl: '/api', fetcher }))
    expect(fetcher).toHaveBeenCalledWith(url, expect.objectContaining({ method }))
  })

  it('AD-08: lỗi → CmsAdminApiError có code + details', async () => {
    const fetcher = vi.fn(async (_url: string, _init?: RequestInit) => fail(400, 'CMS_CONTENT_SCHEMA_INVALID', ['answer.en: Required']))
    const err = await createCmsAdminApi({ apiBaseUrl: '/api', fetcher }).createContent('b', { contentType: 'faq_item', content: {} }).catch((e: unknown) => e)
    expect(err).toBeInstanceOf(CmsAdminApiError)
    expect(err).toMatchObject({ status: 400, code: 'CMS_CONTENT_SCHEMA_INVALID', details: ['answer.en: Required'] })
  })

  it('body không phải JSON → CMS_NETWORK_ERROR', async () => {
    const fetcher = vi.fn(async (_url: string, _init?: RequestInit) => new Response('gateway', { status: 502 }))
    await expect(createCmsAdminApi({ apiBaseUrl: '/api', fetcher }).registry()).rejects.toMatchObject({ code: 'CMS_NETWORK_ERROR' })
  })

  it('AD-04: uploadImage = presign → PUT (uploadFetcher, không gắn auth) → confirm', async () => {
    const calls: string[] = []
    const fetcher = vi.fn(async (url: string) => {
      calls.push(url)
      return url.endsWith('/presign')
        ? ok({ objectKey: 'cms/content/a.png', uploadUrl: 'https://s3/up', expiresIn: 600, headers: { 'Content-Type': 'image/png' } })
        : ok({ objectKey: 'cms/content/a.webp', width: 10, height: 10 })
    })
    const uploadFetcher = vi.fn(async (_url: string, _init?: RequestInit) => new Response(null, { status: 200 }))
    const api = createCmsAdminApi({ apiBaseUrl: '/api', fetcher, uploadFetcher })
    const file = new File([new Uint8Array([1, 2])], 'a.png', { type: 'image/png' })
    expect(await api.uploadImage(file, 'content')).toEqual({ objectKey: 'cms/content/a.webp', width: 10, height: 10 })
    expect(calls).toEqual(['/api/admin/cms/media/presign', '/api/admin/cms/media/confirm'])
    expect(uploadFetcher).toHaveBeenCalledWith('https://s3/up', expect.objectContaining({ method: 'PUT', body: file, headers: { 'Content-Type': 'image/png' } }))
  })

  it('upload PUT lỗi → CMS_MEDIA_UPLOAD_FAILED, không gọi confirm', async () => {
    const fetcher = vi.fn(async (_url: string, _init?: RequestInit) => ok({ objectKey: 'k', uploadUrl: 'https://s3/up', expiresIn: 600, headers: {} }))
    const uploadFetcher = vi.fn(async (_url: string, _init?: RequestInit) => new Response(null, { status: 403 }))
    const api = createCmsAdminApi({ apiBaseUrl: '/api', fetcher, uploadFetcher })
    await expect(api.uploadImage(new File(['x'], 'a.png', { type: 'image/png' }), 'content')).rejects.toMatchObject({ code: 'CMS_MEDIA_UPLOAD_FAILED' })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
})
