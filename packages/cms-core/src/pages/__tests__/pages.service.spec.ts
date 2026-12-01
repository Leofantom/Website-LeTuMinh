import { describe, expect, it } from 'vitest'
import { ACTOR, buildContext, errorCodeOf } from '../../__tests__/helpers'
import { FixedPagesSeeder } from '../fixed-pages.seeder'

describe('PagesService.create', () => {
  it('PG-01 + PG-09: sinh slug từ title defaultLocale, lưu title dạng JSON-string', async () => {
    const ctx = buildContext()
    const page = await ctx.pages.create({ title: { vi: 'Giới thiệu Công ty', en: 'About us' } }, ACTOR)
    expect(page.slug).toBe('gioi-thieu-cong-ty')
    expect(page.status).toBe('draft')
    expect(page.blocks).toEqual([])
    const row = ctx.prisma.__tables.cmsPage[0]!
    expect(row.title).toBe('{"vi":"Giới thiệu Công ty","en":"About us"}')
    expect(row.createdBy).toBe(ACTOR.id)
  })

  it('PG-02: slug tự sinh bị trùng → hậu tố -2', async () => {
    const ctx = buildContext()
    await ctx.pages.create({ title: { vi: 'Giới thiệu', en: 'x' } }, ACTOR)
    const second = await ctx.pages.create({ title: { vi: 'Giới thiệu', en: 'y' } }, ACTOR)
    expect(second.slug).toBe('gioi-thieu-2')
  })

  it('PG-03: slug nhập tay trùng → CMS_SLUG_TAKEN', async () => {
    const ctx = buildContext()
    await ctx.pages.create({ title: { vi: 'A', en: 'A' }, slug: 'a' }, ACTOR)
    expect(await errorCodeOf(ctx.pages.create({ title: { vi: 'B', en: 'B' }, slug: 'a' }, ACTOR))).toBe('CMS_SLUG_TAKEN')
  })

  it('PG-04: mode fixed → CMS_PAGE_FIXED', async () => {
    const ctx = buildContext({ options: { pages: { mode: 'fixed', fixedSlugs: ['trang-chu'] } } })
    expect(await errorCodeOf(ctx.pages.create({ title: { vi: 'A', en: 'A' } }, ACTOR))).toBe('CMS_PAGE_FIXED')
  })

  it('PG-11: ghi audit log create', async () => {
    const ctx = buildContext()
    const page = await ctx.pages.create({ title: { vi: 'A', en: 'A' } }, ACTOR)
    expect(ctx.prisma.__tables.cmsAuditLog).toMatchObject([
      { entityType: 'page', entityId: page.id, action: 'create', actorId: ACTOR.id },
    ])
  })
})

describe('PagesService.update / remove', () => {
  it('đổi title/slug, invalidate cache slug cũ và mới', async () => {
    const ctx = buildContext()
    const page = await ctx.pages.create({ title: { vi: 'A', en: 'A' }, slug: 'cu' }, ACTOR)
    await ctx.cache.setPage('cu', { cached: true })
    const updated = await ctx.pages.update(page.id, { slug: 'moi', title: { vi: 'B', en: 'B' } }, ACTOR)
    expect(updated.slug).toBe('moi')
    expect(updated.title).toEqual({ vi: 'B', en: 'B' })
    expect(await ctx.cache.getPage('cu')).toBeNull()
    expect(ctx.prisma.__tables.cmsAuditLog.at(-1)).toMatchObject({
      action: 'update',
      diff: { before: { slug: 'cu' }, after: { slug: 'moi' } },
    })
  })

  it('PG-05: đổi slug trang cố định → CMS_PAGE_FIXED; đổi title vẫn được', async () => {
    const ctx = buildContext({ options: { pages: { mode: 'fixed', fixedSlugs: ['trang-chu'] } } })
    await new FixedPagesSeeder(ctx.prisma, ctx.options).onApplicationBootstrap()
    const id = ctx.prisma.__tables.cmsPage[0]!.id as string
    expect(await errorCodeOf(ctx.pages.update(id, { slug: 'khac' }, ACTOR))).toBe('CMS_PAGE_FIXED')
    expect((await ctx.pages.update(id, { title: { vi: 'Trang chủ', en: 'Home' } }, ACTOR)).title.en).toBe('Home')
  })

  it('PG-03 (update): slug trùng trang khác → CMS_SLUG_TAKEN', async () => {
    const ctx = buildContext()
    await ctx.pages.create({ title: 'A', slug: 'a' } as never, ACTOR)
    const b = await ctx.pages.create({ title: { vi: 'B', en: 'B' }, slug: 'b' }, ACTOR)
    expect(await errorCodeOf(ctx.pages.update(b.id, { slug: 'a' }, ACTOR))).toBe('CMS_SLUG_TAKEN')
  })

  it('404 khi không tồn tại', async () => {
    const ctx = buildContext()
    expect(await errorCodeOf(ctx.pages.update('00000000-0000-4000-8000-000000000000', {}, ACTOR))).toBe('CMS_PAGE_NOT_FOUND')
    expect(await errorCodeOf(ctx.pages.getDetail('00000000-0000-4000-8000-000000000000'))).toBe('CMS_PAGE_NOT_FOUND')
  })

  it('PG-06: xoá trang published → CMS_PAGE_MUST_UNPUBLISH_FIRST; draft xoá được kèm cascade', async () => {
    const ctx = buildContext()
    const page = await ctx.pages.create({ title: { vi: 'A', en: 'A' } }, ACTOR)
    await ctx.blocks.create(page.id, { blockKey: 'hero', blockType: 'hero_banner', label: { vi: 'H', en: 'H' } }, ACTOR)
    await ctx.pages.transition(page.id, 'publish', ACTOR)
    expect(await errorCodeOf(ctx.pages.remove(page.id, ACTOR))).toBe('CMS_PAGE_MUST_UNPUBLISH_FIRST')
    await ctx.pages.transition(page.id, 'unpublish', ACTOR)
    expect(await ctx.pages.remove(page.id, ACTOR)).toEqual({ id: page.id })
    expect(ctx.prisma.__tables.cmsBlock).toHaveLength(0)
  })

  it('mode fixed → không xoá được', async () => {
    const ctx = buildContext({ options: { pages: { mode: 'fixed', fixedSlugs: ['footer'] } } })
    await new FixedPagesSeeder(ctx.prisma, ctx.options).onApplicationBootstrap()
    const id = ctx.prisma.__tables.cmsPage[0]!.id as string
    expect(await errorCodeOf(ctx.pages.remove(id, ACTOR))).toBe('CMS_PAGE_FIXED')
  })
})

describe('PagesService.transition', () => {
  it('PG-07/PG-08: publish → publish lỗi; archive → publish được; ghi audit', async () => {
    const ctx = buildContext()
    const page = await ctx.pages.create({ title: { vi: 'A', en: 'A' } }, ACTOR)
    expect((await ctx.pages.transition(page.id, 'publish', ACTOR)).status).toBe('published')
    expect(await errorCodeOf(ctx.pages.transition(page.id, 'publish', ACTOR))).toBe('CMS_PAGE_INVALID_TRANSITION')
    expect((await ctx.pages.transition(page.id, 'archive', ACTOR)).status).toBe('archived')
    expect((await ctx.pages.transition(page.id, 'publish', ACTOR)).status).toBe('published')
    expect(ctx.prisma.__tables.cmsAuditLog.map((l) => l.action)).toEqual(['create', 'publish', 'archive', 'publish'])
  })
})

describe('PagesService.list / getDetail', () => {
  it('phân trang, lọc status, tìm kiếm theo slug/title, blockCount', async () => {
    const ctx = buildContext()
    const a = await ctx.pages.create({ title: { vi: 'Trang chủ', en: 'Home' }, slug: 'trang-chu' }, ACTOR)
    await ctx.pages.create({ title: { vi: 'Liên hệ', en: 'Contact' }, slug: 'lien-he' }, ACTOR)
    await ctx.pages.create({ title: { vi: 'Giới thiệu', en: 'About' }, slug: 'gioi-thieu' }, ACTOR)
    await ctx.blocks.create(a.id, { blockKey: 'hero', blockType: 'hero_banner', label: { vi: 'H', en: 'H' } }, ACTOR)
    await ctx.pages.transition(a.id, 'publish', ACTOR)

    const all = await ctx.pages.list({ page: 1, limit: 2 })
    expect(all.items).toHaveLength(2)
    expect(all.pagination).toEqual({ page: 1, pageSize: 2, totalItems: 3, totalPages: 2, hasNextPage: true, hasPrevPage: false })

    const published = await ctx.pages.list({ page: 1, limit: 20, status: 'published' })
    expect(published.items.map((p) => p.slug)).toEqual(['trang-chu'])
    expect(published.items[0]?.blockCount).toBe(1)

    const search = await ctx.pages.list({ page: 1, limit: 20, search: 'contact' })
    expect(search.items.map((p) => p.slug)).toEqual(['lien-he'])
  })

  it('getDetail trả block (kể cả ẩn) + content theo displayOrder', async () => {
    const ctx = buildContext()
    const page = await ctx.pages.create({ title: { vi: 'A', en: 'A' } }, ACTOR)
    const b2 = await ctx.blocks.create(page.id, { blockKey: 'b2', blockType: 'rich_text_section', label: 'B2', displayOrder: 5 } as never, ACTOR)
    const b1 = await ctx.blocks.create(page.id, { blockKey: 'b1', blockType: 'rich_text_section', label: { vi: 'B1', en: 'B1' }, displayOrder: 1, isVisible: false }, ACTOR)
    await ctx.contents.create(b2.id, { contentType: 'heading', content: { text: { vi: 'x', en: 'x' } } }, ACTOR)
    const detail = await ctx.pages.getDetail(page.id)
    expect(detail.blocks.map((b) => b.id)).toEqual([b1.id, b2.id])
    expect(detail.blocks[1]?.contents).toHaveLength(1)
    expect(detail.blocks[1]?.label).toEqual({ vi: 'B2', en: 'B2' })
  })
})

describe('FixedPagesSeeder', () => {
  it('CF-03: tạo đủ trang cố định ở draft, chạy lại không nhân bản', async () => {
    const ctx = buildContext({ options: { pages: { mode: 'fixed', fixedSlugs: ['trang-chu', 'footer'] } } })
    const seeder = new FixedPagesSeeder(ctx.prisma, ctx.options)
    await seeder.onApplicationBootstrap()
    await seeder.onApplicationBootstrap()
    expect(ctx.prisma.__tables.cmsPage.map((p) => [p.slug, p.status])).toEqual([
      ['trang-chu', 'draft'],
      ['footer', 'draft'],
    ])
  })

  it('mode dynamic → không làm gì', async () => {
    const ctx = buildContext()
    await new FixedPagesSeeder(ctx.prisma, ctx.options).onApplicationBootstrap()
    expect(ctx.prisma.__tables.cmsPage).toHaveLength(0)
  })
})

describe('AuditLogService.listForPage', () => {
  it('trả log của trang + block + content, mới nhất trước, có actorName', async () => {
    const ctx = buildContext()
    const page = await ctx.pages.create({ title: { vi: 'A', en: 'A' } }, ACTOR)
    const block = await ctx.blocks.create(page.id, { blockKey: 'b', blockType: 'rich_text_section', label: { vi: 'B', en: 'B' } }, ACTOR)
    await ctx.contents.create(block.id, { contentType: 'heading', content: { text: { vi: 'x', en: 'x' } } }, ACTOR)
    const logs = await ctx.audit.listForPage(page.id, { page: 1, limit: 10 })
    expect(logs.items.map((l) => l.entityType)).toEqual(['content', 'block', 'page'])
    expect(logs.items[0]?.actorName).toBe('User 1111')
    const onlyBlocks = await ctx.audit.listForPage(page.id, { page: 1, limit: 10, entityType: 'block' })
    expect(onlyBlocks.items).toHaveLength(1)
  })
})
