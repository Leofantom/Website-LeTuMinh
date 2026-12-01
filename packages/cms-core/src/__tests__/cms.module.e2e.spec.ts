import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { afterEach, describe, expect, it } from 'vitest'
import type { CmsAuthAdapter, CmsPermission } from '../adapters/auth'
import { MemoryCacheAdapter } from '../cache/memory-cache.adapter'
import { CmsModule, type CmsModuleOptions } from '../cms.module'
import { MemoryStorageAdapter } from '../storage/memory-storage.adapter'
import { createFakeCmsPrisma } from '../testing/fake-prisma'
import { TEST_SECRET } from './helpers'

/** Auth demo: header x-actor = id, x-perms = "read,manage,publish", x-scopes = "general,privacy" */
const headerAuth: CmsAuthAdapter = {
  resolveActor: async (req) => {
    const id = (req as { headers: Record<string, string | undefined> }).headers['x-actor']
    return id ? { id } : null
  },
  can: () => true,
}

let app: INestApplication | undefined
afterEach(async () => {
  await app?.close()
  app = undefined
})

const boot = async (overrides: Partial<CmsModuleOptions> = {}, auth: CmsAuthAdapter = headerAuth) => {
  const prisma = createFakeCmsPrisma()
  const moduleRef = await Test.createTestingModule({
    imports: [
      CmsModule.forRoot({
        preview: { secret: TEST_SECRET },
        prisma: { useValue: prisma },
        auth: { useValue: auth },
        storage: { useValue: new MemoryStorageAdapter({ publicBaseUrl: 'https://cdn.test' }) },
        cache: { useValue: new MemoryCacheAdapter() },
        ...overrides,
      }),
    ],
  }).compile()
  app = moduleRef.createNestApplication({ logger: false })
  await app.init()
  return { http: request(app.getHttpServer()), prisma }
}

const permAuth = (perms: CmsPermission[], deniedScopes: string[] = []): CmsAuthAdapter => ({
  resolveActor: async (req) => {
    const id = (req as { headers: Record<string, string | undefined> }).headers['x-actor']
    return id ? { id } : null
  },
  can: (_actor, permission, ctx) => perms.includes(permission) && !deniedScopes.includes(ctx.scope),
})

const ACTOR_ID = '22222222-2222-4222-8222-222222222222'

describe('CmsModule (HTTP)', () => {
  it('AU-01: không có actor → 401 CMS_UNAUTHENTICATED với envelope lỗi', async () => {
    const { http } = await boot()
    const res = await http.get('/admin/cms/pages').set('x-request-id', 'req-1')
    expect(res.status).toBe(401)
    expect(res.body).toMatchObject({
      success: false,
      statusCode: 401,
      error: { code: 'CMS_UNAUTHENTICATED' },
      requestId: 'req-1',
    })
    expect(typeof res.body.timestamp).toBe('string')
  })

  it('luồng chính: tạo trang → block → content → publish → đọc public (envelope thành công)', async () => {
    const { http } = await boot()
    const created = await http.post('/admin/cms/pages').set('x-actor', ACTOR_ID).send({ title: 'Trang chủ' })
    expect(created.status).toBe(201)
    expect(created.body).toMatchObject({ success: true, statusCode: 201, data: { slug: 'trang-chu', title: { vi: 'Trang chủ', en: 'Trang chủ' } } })
    const pageId = created.body.data.id as string

    const block = await http
      .post(`/admin/cms/pages/${pageId}/blocks`)
      .set('x-actor', ACTOR_ID)
      .send({ blockKey: 'faq', blockType: 'faq_list', label: { vi: 'FAQ', en: 'FAQ' } })
    expect(block.status).toBe(201)

    const content = await http
      .post(`/admin/cms/blocks/${block.body.data.id}/contents`)
      .set('x-actor', ACTOR_ID)
      .send({ contentType: 'faq_item', content: { question: { vi: 'Hỏi', en: 'Q' }, answer: { vi: '<p>Đáp</p>', en: '<p>A</p>' } } })
    expect(content.status).toBe(201)

    expect((await http.get('/cms/pages/trang-chu')).status).toBe(404)
    const published = await http.post(`/admin/cms/pages/${pageId}/publish`).set('x-actor', ACTOR_ID)
    expect(published.status).toBe(200)
    expect(published.body.data.status).toBe('published')

    const pub = await http.get('/cms/pages/trang-chu')
    expect(pub.status).toBe(200)
    expect(pub.headers['cache-control']).toBe('public, max-age=60, stale-while-revalidate=300')
    expect(pub.body.data.blocks[0].contents[0].content.answer).toEqual({ vi: '<p>Đáp</p>', en: '<p>A</p>' })

    const list = await http.get('/admin/cms/pages?limit=1').set('x-actor', ACTOR_ID)
    expect(list.body).toMatchObject({ data: { items: [{ slug: 'trang-chu', blockCount: 1 }] }, meta: { pagination: { totalItems: 1 } } })

    const logs = await http.get(`/admin/cms/pages/${pageId}/audit-logs`).set('x-actor', ACTOR_ID)
    expect(logs.body.data.items.map((l: { action: string }) => l.action)).toEqual(['publish', 'create', 'create', 'create'])
  })

  it('validation lỗi → 400 CMS_VALIDATION_FAILED kèm details', async () => {
    const { http } = await boot()
    const res = await http.get('/admin/cms/pages?limit=0').set('x-actor', ACTOR_ID)
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('CMS_VALIDATION_FAILED')
    expect(res.body.error.details[0]).toMatch(/^limit/)
  })

  it('AU-02 / AU-03: thiếu quyền → 403 CMS_FORBIDDEN', async () => {
    const { http } = await boot({}, permAuth(['read']))
    expect((await http.get('/admin/cms/pages').set('x-actor', ACTOR_ID)).status).toBe(200)
    const res = await http.post('/admin/cms/pages').set('x-actor', ACTOR_ID).send({ title: 'A' })
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('CMS_FORBIDDEN')
  })

  it('AU-04: scopeResolver trả privacy, adapter từ chối scope privacy → 403 khi sửa block trang privacy', async () => {
    const prisma = createFakeCmsPrisma()
    const page = await prisma.cmsPage.create({ data: { slug: 'chinh-sach-bao-mat', title: 'P', createdBy: ACTOR_ID, updatedBy: ACTOR_ID } })
    const block = await prisma.cmsBlock.create({ data: { pageId: page.id, blockKey: 'b', blockType: 'rich_text_section', label: 'B' } })
    const { http } = await boot(
      { prisma: { useValue: prisma }, scopeResolver: (p) => (p.slug === 'chinh-sach-bao-mat' ? 'privacy' : 'general') },
      permAuth(['read', 'manage', 'publish'], ['privacy']),
    )
    const res = await http.patch(`/admin/cms/blocks/${block.id}`).set('x-actor', ACTOR_ID).send({ isVisible: false })
    expect(res.status).toBe(403)
    const missing = await http.patch('/admin/cms/blocks/00000000-0000-4000-8000-000000000000').set('x-actor', ACTOR_ID).send({})
    expect(missing.status).toBe(404)
    expect(missing.body.error.code).toBe('CMS_BLOCK_NOT_FOUND')
  })

  it('CF-04: routePrefix áp cho mọi route CMS', async () => {
    const { http } = await boot({ routePrefix: 'api/v1' })
    expect((await http.get('/api/v1/cms/pages/none')).status).toBe(404)
    expect((await http.get('/api/v1/cms/pages/none')).body.error.code).toBe('CMS_PAGE_NOT_FOUND')
    expect((await http.get('/api/v1/admin/cms/registry').set('x-actor', ACTOR_ID)).body.data.locales).toEqual(['vi', 'en'])
  })

  it('envelope: false → trả dữ liệu thô và lỗi dạng { code, message }', async () => {
    const { http } = await boot({ envelope: false })
    const registry = await http.get('/admin/cms/registry').set('x-actor', ACTOR_ID)
    expect(registry.body.locales).toEqual(['vi', 'en'])
    const err = await http.get('/cms/pages/none')
    expect(err.status).toBe(404)
    expect(err.body).toMatchObject({ code: 'CMS_PAGE_NOT_FOUND' })
    expect(err.body.success).toBeUndefined()
  })

  it('preview token + preview public (no-store) + media presign', async () => {
    const { http } = await boot()
    const created = await http.post('/admin/cms/pages').set('x-actor', ACTOR_ID).send({ title: 'Nháp', slug: 'nhap' })
    const token = await http.post(`/admin/cms/pages/${created.body.data.id}/preview-token`).set('x-actor', ACTOR_ID)
    expect(token.status).toBe(200)
    const preview = await http.get(`/cms/pages/nhap/preview?token=${token.body.data.token}`)
    expect(preview.status).toBe(200)
    expect(preview.headers['cache-control']).toBe('no-store')
    expect((await http.get('/cms/pages/nhap/preview?token=bad')).status).toBe(401)

    const presign = await http
      .post('/admin/cms/media/presign')
      .set('x-actor', ACTOR_ID)
      .send({ fileName: 'a.png', contentType: 'image/png', preset: 'banner' })
    expect(presign.status).toBe(200)
    expect(presign.body.data.objectKey).toMatch(/^cms\/banner\//)
  })

  it('PUT reorder và DELETE trả { id }', async () => {
    const { http } = await boot()
    const page = await http.post('/admin/cms/pages').set('x-actor', ACTOR_ID).send({ title: 'R', slug: 'r' })
    const pid = page.body.data.id as string
    const a = await http.post(`/admin/cms/pages/${pid}/blocks`).set('x-actor', ACTOR_ID).send({ blockKey: 'a', blockType: 'faq_list', label: 'A' })
    const b = await http.post(`/admin/cms/pages/${pid}/blocks`).set('x-actor', ACTOR_ID).send({ blockKey: 'b', blockType: 'faq_list', label: 'B' })
    const re = await http
      .put(`/admin/cms/pages/${pid}/blocks/reorder`)
      .set('x-actor', ACTOR_ID)
      .send({ order: [b.body.data.id, a.body.data.id] })
    expect(re.status).toBe(200)
    expect(re.body.data.items[0]).toEqual({ id: b.body.data.id, displayOrder: 0 })
    const del = await http.delete(`/admin/cms/blocks/${a.body.data.id}`).set('x-actor', ACTOR_ID)
    expect(del.body.data).toEqual({ id: a.body.data.id })
  })

  it('lỗi không lường trước → 500 CMS_INTERNAL_ERROR, không lộ stack', async () => {
    const prisma = createFakeCmsPrisma()
    prisma.cmsPage.findMany = async () => {
      throw new Error('secret db detail')
    }
    const { http } = await boot({ prisma: { useValue: prisma } })
    const res = await http.get('/admin/cms/pages').set('x-actor', ACTOR_ID)
    expect(res.status).toBe(500)
    expect(res.body.error.code).toBe('CMS_INTERNAL_ERROR')
    expect(JSON.stringify(res.body)).not.toContain('secret db detail')
  })
})
