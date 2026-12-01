import { describe, expect, it, vi } from 'vitest'
import { CmsApiError, createCmsClient, pickText, sanitizeForRender } from '../index'

const page = { slug: 'trang-chu', title: { vi: 'Trang chủ', en: 'Home' }, metaDescription: null, ogImageUrl: null, blocks: [] }

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('createCmsClient', () => {
  it('getPage: gọi đúng URL, bóc envelope', async () => {
    const fetch = vi.fn(async () => jsonResponse(200, { success: true, statusCode: 200, data: page }))
    const cms = createCmsClient({ baseUrl: 'https://api.test/api/v1/', fetch })
    expect(await cms.getPage('trang-chu')).toEqual(page)
    expect(fetch).toHaveBeenCalledWith('https://api.test/api/v1/cms/pages/trang-chu', expect.objectContaining({ method: 'GET' }))
  })

  it('SD-01: 404 → null', async () => {
    const fetch = vi.fn(async () => jsonResponse(404, { success: false, statusCode: 404, error: { code: 'CMS_PAGE_NOT_FOUND', message: 'x' } }))
    expect(await createCmsClient({ baseUrl: '/api', fetch }).getPage('none')).toBeNull()
  })

  it('SD-02: 500 → throw CmsApiError có code/status', async () => {
    const fetch = vi.fn(async () => jsonResponse(500, { success: false, statusCode: 500, error: { code: 'CMS_INTERNAL_ERROR', message: 'Lỗi' } }))
    const err = await createCmsClient({ baseUrl: '/api', fetch }).getPage('x').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(CmsApiError)
    expect(err).toMatchObject({ status: 500, code: 'CMS_INTERNAL_ERROR', message: 'Lỗi' })
  })

  it('lỗi mạng / body không phải JSON → CmsApiError CMS_NETWORK_ERROR', async () => {
    const fetch = vi.fn(async () => new Response('<html>bad gateway</html>', { status: 502 }))
    await expect(createCmsClient({ baseUrl: '/api', fetch }).getPage('x')).rejects.toMatchObject({ code: 'CMS_NETWORK_ERROR', status: 502 })
  })

  it('getPreview: encode slug + token; 401 → throw', async () => {
    const fetch = vi.fn(async () => jsonResponse(200, { success: true, statusCode: 200, data: page }))
    await createCmsClient({ baseUrl: '/api', fetch }).getPreview('trang chủ', 'a.b+c')
    expect(fetch).toHaveBeenCalledWith('/api/cms/pages/trang%20ch%E1%BB%A7/preview?token=a.b%2Bc', expect.anything())
    const denied = vi.fn(async () => jsonResponse(401, { success: false, statusCode: 401, error: { code: 'CMS_PREVIEW_TOKEN_EXPIRED', message: 'x' } }))
    await expect(createCmsClient({ baseUrl: '/api', fetch: denied }).getPreview('a', 't')).rejects.toMatchObject({ code: 'CMS_PREVIEW_TOKEN_EXPIRED' })
  })

  it('envelope: false → dùng body trực tiếp', async () => {
    const fetch = vi.fn(async () => jsonResponse(200, page))
    expect(await createCmsClient({ baseUrl: '/api', fetch, envelope: false }).getPage('trang-chu')).toEqual(page)
  })

  it('headers tuỳ chọn được gửi kèm', async () => {
    const fetch = vi.fn(async () => jsonResponse(200, { success: true, data: page }))
    await createCmsClient({ baseUrl: '/api', fetch, headers: { 'x-site': 'a' } }).getPage('x')
    expect(fetch).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ headers: expect.objectContaining({ 'x-site': 'a' }) }))
  })
})

describe('re-export', () => {
  it('pickText', () => {
    expect(pickText({ vi: 'A', en: '' }, 'en', 'vi')).toBe('A')
  })
})

describe('sanitizeForRender', () => {
  it('loại script/handler phía client (phòng thủ lớp 2)', () => {
    const out = sanitizeForRender('<p onclick="x()">Hi</p><script>alert(1)</script><img src="a.png" onerror="y()">')
    expect(out).toBe('<p>Hi</p><img src="a.png">')
  })
})
