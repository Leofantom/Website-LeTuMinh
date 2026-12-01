import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from './helpers/app'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
})
afterAll(async () => t.close())
beforeEach(async () => t.reset())

const newPage = async (slug = 'trang') =>
  (await t.as().post('/api/v1/admin/cms/pages').send({ title: slug, slug })).body.data as { id: string }

const newBlock = async (pageId: string, blockKey: string, blockType = 'faq_list') =>
  (await t.as().post(`/api/v1/admin/cms/pages/${pageId}/blocks`).send({ blockKey, blockType, label: blockKey })).body
    .data as { id: string }

describe('Blocks & Contents (Postgres thật)', () => {
  it('BL-02/BL-03: unique (page_id, block_key) do DB đảm bảo', async () => {
    const a = await newPage('a')
    const b = await newPage('b')
    await newBlock(a.id, 'faq')
    const dup = await t.as().post(`/api/v1/admin/cms/pages/${a.id}/blocks`).send({ blockKey: 'faq', blockType: 'faq_list', label: 'x' })
    expect(dup.status).toBe(409)
    expect((await t.as().post(`/api/v1/admin/cms/pages/${b.id}/blocks`).send({ blockKey: 'faq', blockType: 'faq_list', label: 'x' })).status).toBe(201)
  })

  it('group_keys TEXT[] và is_visible lưu đúng kiểu', async () => {
    const p = await newPage()
    const res = await t
      .as()
      .post(`/api/v1/admin/cms/pages/${p.id}/blocks`)
      .send({ blockKey: 'g', blockType: 'rich_text_section', label: 'G', groupKeys: ['a', 'b'], isVisible: false })
    expect(res.body.data).toMatchObject({ groupKeys: ['a', 'b'], isVisible: false })
    const rows = await t.prisma.$queryRawUnsafe<{ group_keys: string[] }[]>('SELECT group_keys FROM cms_blocks')
    expect(rows[0]?.group_keys).toEqual(['a', 'b'])
  })

  it('CO-03: sanitize lưu thật vào JSONB; content type custom của playground (testimonial)', async () => {
    const p = await newPage()
    const faq = await newBlock(p.id, 'faq')
    const res = await t
      .as()
      .post(`/api/v1/admin/cms/blocks/${faq.id}/contents`)
      .send({ contentType: 'faq_item', content: { question: { vi: 'Hỏi', en: 'Q' }, answer: { vi: '<p onclick="x()">Đáp<script>1</script></p>', en: '<p>A</p>' } } })
    expect(res.status).toBe(201)
    const rows = await t.prisma.$queryRawUnsafe<{ content: { answer: { vi: string } } }[]>('SELECT content FROM cms_contents')
    expect(rows[0]?.content.answer.vi).toBe('<p>Đáp</p>')

    const testimonials = await newBlock(p.id, 'reviews', 'testimonials')
    const custom = await t
      .as()
      .post(`/api/v1/admin/cms/blocks/${testimonials.id}/contents`)
      .send({ contentType: 'testimonial', content: { quote: { vi: 'Tuyệt vời', en: 'Great' }, author: 'An', rating: 5 } })
    expect(custom.status).toBe(201)
    const bad = await t
      .as()
      .post(`/api/v1/admin/cms/blocks/${testimonials.id}/contents`)
      .send({ contentType: 'testimonial', content: { quote: { vi: 'x', en: 'x' }, author: 'An', rating: 9 } })
    expect(bad.status).toBe(400)
    expect(bad.body.error.code).toBe('CMS_CONTENT_SCHEMA_INVALID')
    expect(bad.body.error.details.some((d: string) => d.startsWith('rating'))).toBe(true)
  })

  it('BL-07/BL-08: reorder ghi display_order; xoá block cascade contents ở DB', async () => {
    const p = await newPage()
    const a = await newBlock(p.id, 'a')
    const b = await newBlock(p.id, 'b')
    await t.as().post(`/api/v1/admin/cms/blocks/${a.id}/contents`).send({ contentType: 'heading', content: { text: { vi: 'h', en: 'h' } } })
    await t.as().put(`/api/v1/admin/cms/pages/${p.id}/blocks/reorder`).send({ order: [b.id, a.id] })
    const order = await t.prisma.$queryRawUnsafe<{ block_key: string }[]>('SELECT block_key FROM cms_blocks ORDER BY display_order')
    expect(order.map((r) => r.block_key)).toEqual(['b', 'a'])
    const mismatch = await t.as().put(`/api/v1/admin/cms/pages/${p.id}/blocks/reorder`).send({ order: [a.id] })
    expect(mismatch.body.error.code).toBe('CMS_REORDER_MISMATCH')
    await t.as().delete(`/api/v1/admin/cms/blocks/${a.id}`)
    const count = await t.prisma.$queryRawUnsafe<{ n: number }[]>('SELECT count(*)::int AS n FROM cms_contents')
    expect(count[0]?.n).toBe(0)
  })

  it('CO-07: lỗi giữa transaction không để lại content mồ côi (rollback thật)', async () => {
    const p = await newPage()
    const blk = await newBlock(p.id, 'a')
    type TxFn = (tx: object) => Promise<unknown>
    const prisma = t.prisma as unknown as { $transaction: (fn: TxFn) => Promise<unknown> }
    const originalTransaction = prisma.$transaction.bind(t.prisma)
    // Transaction thật của Postgres, nhưng lệnh ghi audit bên trong bị lỗi → toàn bộ phải rollback.
    prisma.$transaction = (fn: TxFn) =>
      originalTransaction((tx) =>
        fn(
          new Proxy(tx, {
            get: (target, prop, receiver) =>
              prop === 'cmsAuditLog'
                ? { create: () => Promise.reject(new Error('audit down')) }
                : Reflect.get(target, prop, receiver),
          }),
        ),
      )
    try {
      const res = await t
        .as()
        .post(`/api/v1/admin/cms/blocks/${blk.id}/contents`)
        .send({ contentType: 'heading', content: { text: { vi: 'h', en: 'h' } } })
      expect(res.status).toBe(500)
      expect(res.body.error.code).toBe('CMS_INTERNAL_ERROR')
    } finally {
      prisma.$transaction = originalTransaction
    }
    const count = await t.prisma.$queryRawUnsafe<{ n: number }[]>('SELECT count(*)::int AS n FROM cms_contents')
    expect(count[0]?.n).toBe(0)
  })
})
