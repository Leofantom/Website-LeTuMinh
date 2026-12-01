import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { ACTOR, createTestApp, type TestApp } from './helpers/app'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
})
afterAll(async () => t.close())
beforeEach(async () => t.reset())

describe('Pages (Postgres thật)', () => {
  it('tạo trang: lưu title JSON-string vào cột TEXT, slug không dấu, created_by = actor', async () => {
    const res = await t.as().post('/api/v1/admin/cms/pages').send({ title: { vi: 'Giới thiệu', en: 'About' } })
    expect(res.status).toBe(201)
    expect(res.body.data).toMatchObject({ slug: 'gioi-thieu', status: 'draft', title: { vi: 'Giới thiệu', en: 'About' } })
    const rows = await t.prisma.$queryRawUnsafe<{ title: string; created_by: string }[]>(
      'SELECT title, created_by::text FROM cms_pages',
    )
    expect(rows).toEqual([{ title: '{"vi":"Giới thiệu","en":"About"}', created_by: ACTOR }])
  })

  it('PG-02/PG-03: slug tự sinh thêm -2; slug nhập tay trùng → 409', async () => {
    await t.as().post('/api/v1/admin/cms/pages').send({ title: 'Liên hệ' })
    const second = await t.as().post('/api/v1/admin/cms/pages').send({ title: 'Liên hệ' })
    expect(second.body.data.slug).toBe('lien-he-2')
    const dup = await t.as().post('/api/v1/admin/cms/pages').send({ title: 'X', slug: 'lien-he' })
    expect(dup.status).toBe(409)
    expect(dup.body.error.code).toBe('CMS_SLUG_TAKEN')
  })

  it('PG-06/PG-07: chuyển trạng thái và xoá', async () => {
    const page = (await t.as().post('/api/v1/admin/cms/pages').send({ title: 'A', slug: 'a' })).body.data
    expect((await t.as().post(`/api/v1/admin/cms/pages/${page.id}/publish`)).body.data.status).toBe('published')
    const again = await t.as().post(`/api/v1/admin/cms/pages/${page.id}/publish`)
    expect(again.status).toBe(409)
    expect(again.body.error.code).toBe('CMS_PAGE_INVALID_TRANSITION')
    const del = await t.as().delete(`/api/v1/admin/cms/pages/${page.id}`)
    expect(del.body.error.code).toBe('CMS_PAGE_MUST_UNPUBLISH_FIRST')
    await t.as().post(`/api/v1/admin/cms/pages/${page.id}/archive`)
    expect((await t.as().delete(`/api/v1/admin/cms/pages/${page.id}`)).body.data).toEqual({ id: page.id })
  })

  it('PG-10 + tìm kiếm: phân trang và lọc', async () => {
    for (const s of ['alpha', 'beta', 'gamma']) await t.as().post('/api/v1/admin/cms/pages').send({ title: s, slug: s })
    const page1 = await t.as().get('/api/v1/admin/cms/pages?limit=2&page=1')
    expect(page1.body.meta.pagination).toMatchObject({ totalItems: 3, totalPages: 2, hasNextPage: true })
    const search = await t.as().get('/api/v1/admin/cms/pages?search=GAM')
    expect(search.body.data.items.map((p: { slug: string }) => p.slug)).toEqual(['gamma'])
    expect((await t.as().get('/api/v1/admin/cms/pages?limit=101')).status).toBe(400)
  })

  it('id không phải UUID → 404 (không lỗi kiểu dữ liệu Postgres)', async () => {
    const res = await t.as().get('/api/v1/admin/cms/pages/not-a-uuid')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('CMS_PAGE_NOT_FOUND')
  })

  it('AU-01/AU-02: thiếu actor → 401; chỉ có quyền read mà ghi → 403', async () => {
    expect((await t.http.get('/api/v1/admin/cms/pages')).status).toBe(401)
    expect((await t.as('read').post('/api/v1/admin/cms/pages').send({ title: 'x' })).status).toBe(403)
    expect((await t.as('read,manage').post('/api/v1/admin/cms/pages').send({ title: 'x' })).status).toBe(201)
  })

  it('audit log lưu trong DB với diff JSONB', async () => {
    const page = (await t.as().post('/api/v1/admin/cms/pages').send({ title: 'A', slug: 'a' })).body.data
    await t.as().patch(`/api/v1/admin/cms/pages/${page.id}`).send({ slug: 'b' })
    const logs = await t.as().get(`/api/v1/admin/cms/pages/${page.id}/audit-logs`)
    expect(logs.body.data.items[0]).toMatchObject({
      action: 'update',
      actorId: ACTOR,
      actorName: 'Demo user',
      diff: { before: { slug: 'a' }, after: { slug: 'b' } },
    })
  })
})
