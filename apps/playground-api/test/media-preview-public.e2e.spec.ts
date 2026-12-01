import sharp from 'sharp'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from './helpers/app'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
})
afterAll(async () => t.close())
beforeEach(async () => t.reset())

describe('Media → Preview → Publish → Public (Postgres thật)', () => {
  it('upload ảnh qua presign/PUT/confirm, gắn vào content, preview rồi publish và đọc public', async () => {
    // 1. Presign → PUT vào endpoint upload của playground → confirm (resize sang webp)
    const presign = await t.as().post('/api/v1/admin/cms/media/presign').send({ fileName: 'hero.png', contentType: 'image/png', preset: 'banner' })
    expect(presign.status).toBe(200)
    const png = await sharp({ create: { width: 3000, height: 1000, channels: 3, background: '#336699' } }).png().toBuffer()
    const uploadPath = new URL(presign.body.data.uploadUrl, 'http://local').pathname
    const put = await t.http.put(uploadPath).set('Content-Type', 'image/png').send(png)
    expect(put.status).toBe(204)
    const confirm = await t.as().post('/api/v1/admin/cms/media/confirm').send({ objectKey: presign.body.data.objectKey, preset: 'banner' })
    expect(confirm.body.data).toMatchObject({ width: 1920, height: 600 })
    expect(confirm.body.data.objectKey).toMatch(/\.webp$/)

    // 2. Trang + block + content ảnh
    const page = (await t.as().post('/api/v1/admin/cms/pages').send({ title: 'Trang chủ', slug: 'trang-chu' })).body.data
    const hero = (await t.as().post(`/api/v1/admin/cms/pages/${page.id}/blocks`).send({ blockKey: 'hero', blockType: 'hero_banner', label: 'Hero' })).body.data
    await t.as().post(`/api/v1/admin/cms/blocks/${hero.id}/contents`).send({ contentType: 'image', content: { key: confirm.body.data.objectKey } })

    // 3. Chưa publish → public 404; preview token xem được
    expect((await t.http.get('/api/v1/cms/pages/trang-chu')).status).toBe(404)
    const token = (await t.as().post(`/api/v1/admin/cms/pages/${page.id}/preview-token`)).body.data
    expect(token.previewPath.startsWith('/api/v1/cms/pages/trang-chu/preview?token=')).toBe(true)
    const preview = await t.http.get(token.previewPath)
    expect(preview.status).toBe(200)
    expect(preview.headers['cache-control']).toBe('no-store')

    // 4. Publish → public trả URL ảnh, ảnh tải được qua endpoint media của playground
    await t.as().post(`/api/v1/admin/cms/pages/${page.id}/publish`)
    const pub = await t.http.get('/api/v1/cms/pages/trang-chu')
    expect(pub.status).toBe(200)
    const image = pub.body.data.blocks[0].contents[0].content
    expect(image.url).toBe(`/playground/media/${confirm.body.data.objectKey}`)
    const file = await t.http.get(image.url)
    expect(file.status).toBe(200)
    expect(file.headers['content-type']).toBe('image/webp')
  })

  it('PB-03: public dùng cache; sửa content → cache bị xoá → thấy nội dung mới', async () => {
    const page = (await t.as().post('/api/v1/admin/cms/pages').send({ title: 'C', slug: 'c' })).body.data
    const blk = (await t.as().post(`/api/v1/admin/cms/pages/${page.id}/blocks`).send({ blockKey: 'b', blockType: 'rich_text_section', label: 'B' })).body.data
    const content = (await t.as().post(`/api/v1/admin/cms/blocks/${blk.id}/contents`).send({ contentType: 'heading', content: { text: { vi: 'Cũ', en: 'Old' } } })).body.data
    await t.as().post(`/api/v1/admin/cms/pages/${page.id}/publish`)
    expect((await t.http.get('/api/v1/cms/pages/c')).body.data.blocks[0].contents[0].content.text.vi).toBe('Cũ')

    // Sửa thẳng DB (bỏ qua service) → vẫn thấy bản cache cũ
    await t.prisma.$executeRawUnsafe(`UPDATE cms_contents SET content = '{"text":{"vi":"DB","en":"DB"}}'::jsonb`)
    expect((await t.http.get('/api/v1/cms/pages/c')).body.data.blocks[0].contents[0].content.text.vi).toBe('Cũ')

    // Sửa qua API → cache bị invalidate
    await t.as().patch(`/api/v1/admin/cms/contents/${content.id}`).send({ content: { text: { vi: 'Mới', en: 'New' } } })
    expect((await t.http.get('/api/v1/cms/pages/c')).body.data.blocks[0].contents[0].content.text.vi).toBe('Mới')
  })

  it('MD-01/MD-02: media sai kiểu/sai key', async () => {
    expect((await t.as().post('/api/v1/admin/cms/media/presign').send({ fileName: 'a.pdf', contentType: 'application/pdf', preset: 'banner' })).body.error.code).toBe(
      'CMS_MEDIA_TYPE_NOT_ALLOWED',
    )
    expect((await t.as().get('/api/v1/admin/cms/media/preview-url?objectKey=../../etc/passwd')).body.error.code).toBe('CMS_MEDIA_KEY_INVALID')
  })

  it('registry trả thêm content type tuỳ biến của playground', async () => {
    const res = await t.as().get('/api/v1/admin/cms/registry')
    expect(res.body.data.blockTypes.map((b: { type: string }) => b.type)).toContain('testimonials')
    expect(res.body.data.contentTypes.find((c: { type: string }) => c.type === 'testimonial').jsonSchema.properties.rating).toMatchObject({
      type: 'integer',
      minimum: 1,
      maximum: 5,
    })
  })
})
