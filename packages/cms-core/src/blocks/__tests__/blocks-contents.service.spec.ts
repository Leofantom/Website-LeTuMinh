import { describe, expect, it } from 'vitest'
import { ACTOR, buildContext, errorCodeOf, type TestContext } from '../../__tests__/helpers'

const setup = async (ctx: TestContext = buildContext()) => {
  const page = await ctx.pages.create({ title: { vi: 'Trang', en: 'Page' }, slug: 'trang' }, ACTOR)
  return { ctx, page }
}

const label = { vi: 'Khối', en: 'Block' }

describe('BlocksService', () => {
  it('tạo block, displayOrder mặc định = cuối danh sách', async () => {
    const { ctx, page } = await setup()
    const a = await ctx.blocks.create(page.id, { blockKey: 'a', blockType: 'faq_list', label }, ACTOR)
    const b = await ctx.blocks.create(page.id, { blockKey: 'b', blockType: 'faq_list', label }, ACTOR)
    expect([a.displayOrder, b.displayOrder]).toEqual([0, 1])
    expect(a).toMatchObject({ isVisible: true, isFeatured: false, groupKeys: [], icon: null, contents: [] })
  })

  it('BL-02: trùng blockKey trong trang → CMS_BLOCK_KEY_TAKEN', async () => {
    const { ctx, page } = await setup()
    await ctx.blocks.create(page.id, { blockKey: 'a', blockType: 'faq_list', label }, ACTOR)
    expect(await errorCodeOf(ctx.blocks.create(page.id, { blockKey: 'a', blockType: 'faq_list', label }, ACTOR))).toBe(
      'CMS_BLOCK_KEY_TAKEN',
    )
  })

  it('BL-03: cùng blockKey ở trang khác → cho phép', async () => {
    const { ctx, page } = await setup()
    const other = await ctx.pages.create({ title: { vi: 'K', en: 'K' }, slug: 'khac' }, ACTOR)
    await ctx.blocks.create(page.id, { blockKey: 'a', blockType: 'faq_list', label }, ACTOR)
    await expect(ctx.blocks.create(other.id, { blockKey: 'a', blockType: 'faq_list', label }, ACTOR)).resolves.toBeTruthy()
  })

  it('BL-04 / BL-05 / 404 trang', async () => {
    const { ctx, page } = await setup(buildContext({ options: { iconKeys: ['music'] } }))
    expect(await errorCodeOf(ctx.blocks.create(page.id, { blockKey: 'a', blockType: 'nope', label }, ACTOR))).toBe('CMS_INVALID_BLOCK_TYPE')
    expect(
      await errorCodeOf(ctx.blocks.create(page.id, { blockKey: 'a', blockType: 'faq_list', label, icon: 'shield' }, ACTOR)),
    ).toBe('CMS_ICON_INVALID')
    expect(
      await errorCodeOf(ctx.blocks.create('00000000-0000-4000-8000-000000000000', { blockKey: 'a', blockType: 'faq_list', label }, ACTOR)),
    ).toBe('CMS_PAGE_NOT_FOUND')
  })

  it('update: đổi blockKey trùng → 409; đổi visible ghi audit diff', async () => {
    const { ctx, page } = await setup()
    await ctx.blocks.create(page.id, { blockKey: 'a', blockType: 'faq_list', label }, ACTOR)
    const b = await ctx.blocks.create(page.id, { blockKey: 'b', blockType: 'faq_list', label }, ACTOR)
    expect(await errorCodeOf(ctx.blocks.update(b.id, { blockKey: 'a' }, ACTOR))).toBe('CMS_BLOCK_KEY_TAKEN')
    const updated = await ctx.blocks.update(b.id, { isVisible: false }, ACTOR)
    expect(updated.isVisible).toBe(false)
    expect(ctx.prisma.__tables.cmsAuditLog.at(-1)).toMatchObject({
      entityType: 'block',
      action: 'update',
      diff: { before: { isVisible: true }, after: { isVisible: false } },
    })
  })

  it('BL-07: reorder ghi display_order 0..n-1 và 1 audit reorder', async () => {
    const { ctx, page } = await setup()
    const ids: string[] = []
    for (const key of ['a', 'b', 'c']) ids.push((await ctx.blocks.create(page.id, { blockKey: key, blockType: 'faq_list', label }, ACTOR)).id)
    const before = ctx.prisma.__tables.cmsAuditLog.length
    const result = await ctx.blocks.reorder(page.id, [ids[2]!, ids[0]!, ids[1]!], ACTOR)
    expect(result.items).toEqual([
      { id: ids[2], displayOrder: 0 },
      { id: ids[0], displayOrder: 1 },
      { id: ids[1], displayOrder: 2 },
    ])
    expect(ctx.prisma.__tables.cmsAuditLog.length - before).toBe(1)
    expect(ctx.prisma.__tables.cmsAuditLog.at(-1)).toMatchObject({ action: 'reorder', entityType: 'page', entityId: page.id })
    expect(await errorCodeOf(ctx.blocks.reorder(page.id, [ids[0]!], ACTOR))).toBe('CMS_REORDER_MISMATCH')
  })

  it('BL-08: xoá block → cascade contents; invalidate cache trang', async () => {
    const { ctx, page } = await setup()
    const b = await ctx.blocks.create(page.id, { blockKey: 'a', blockType: 'faq_list', label }, ACTOR)
    await ctx.contents.create(b.id, { contentType: 'heading', content: { text: { vi: 'x', en: 'x' } } }, ACTOR)
    await ctx.cache.setPage('trang', { cached: true })
    expect(await ctx.blocks.remove(b.id, ACTOR)).toEqual({ id: b.id })
    expect(ctx.prisma.__tables.cmsContent).toHaveLength(0)
    expect(await ctx.cache.getPage('trang')).toBeNull()
    expect(await errorCodeOf(ctx.blocks.remove(b.id, ACTOR))).toBe('CMS_BLOCK_NOT_FOUND')
  })
})

describe('ContentsService', () => {
  const blockIn = async (blockType = 'faq_list', ctx?: TestContext) => {
    const s = await setup(ctx)
    const block = await s.ctx.blocks.create(s.page.id, { blockKey: 'blk', blockType, label }, ACTOR)
    return { ...s, block }
  }

  it('CO-01: content type không được phép trong block', async () => {
    const { ctx, block } = await blockIn()
    expect(
      await errorCodeOf(ctx.contents.create(block.id, { contentType: 'image', content: { key: 'cms/a/b.png' } }, ACTOR)),
    ).toBe('CMS_CONTENT_TYPE_NOT_ALLOWED')
  })

  it('CO-02: payload sai schema', async () => {
    const { ctx, block } = await blockIn()
    expect(await errorCodeOf(ctx.contents.create(block.id, { contentType: 'faq_item', content: {} }, ACTOR))).toBe(
      'CMS_CONTENT_SCHEMA_INVALID',
    )
  })

  it('CO-03 + CO-04: sanitize htmlFields khi lưu', async () => {
    const { ctx, block } = await blockIn()
    const c = await ctx.contents.create(
      block.id,
      {
        contentType: 'faq_item',
        content: {
          question: { vi: 'Hỏi', en: 'Q' },
          answer: {
            vi: '<p>Đáp<script>x()</script></p>',
            en: '<img src="https://s3/cms/content/a.webp?X-Amz-Signature=1" onerror="x()">',
          },
        },
      },
      ACTOR,
    )
    expect(c.content).toEqual({
      question: { vi: 'Hỏi', en: 'Q' },
      answer: { vi: '<p>Đáp</p>', en: '<img src="https://s3/cms/content/a.webp">' },
    })
  })

  it('CO-06: tạo content → invalidate cache trang', async () => {
    const { ctx, block } = await blockIn()
    await ctx.cache.setPage('trang', { cached: true })
    await ctx.contents.create(block.id, { contentType: 'heading', content: { text: { vi: 'a', en: 'a' } } }, ACTOR)
    expect(await ctx.cache.getPage('trang')).toBeNull()
  })

  it('CO-07: lỗi giữa transaction → không có content và không có audit', async () => {
    const { ctx, block } = await blockIn()
    const auditBefore = ctx.prisma.__tables.cmsAuditLog.length
    ctx.prisma.__failNext('cmsAuditLog', 'create')
    await expect(
      ctx.contents.create(block.id, { contentType: 'heading', content: { text: { vi: 'a', en: 'a' } } }, ACTOR),
    ).rejects.toThrow()
    expect(ctx.prisma.__tables.cmsContent).toHaveLength(0)
    expect(ctx.prisma.__tables.cmsAuditLog).toHaveLength(auditBefore)
  })

  it('update thay toàn bộ payload + validate lại; remove; reorder', async () => {
    const { ctx, block } = await blockIn()
    const a = await ctx.contents.create(block.id, { contentType: 'heading', content: { text: { vi: 'a', en: 'a' } } }, ACTOR)
    const b = await ctx.contents.create(block.id, { contentType: 'heading', content: { text: { vi: 'b', en: 'b' } } }, ACTOR)
    expect(b.displayOrder).toBe(1)
    expect((await ctx.contents.update(a.id, { content: { text: { vi: 'A2', en: 'A2' } } }, ACTOR)).content).toEqual({
      text: { vi: 'A2', en: 'A2' },
    })
    expect(await errorCodeOf(ctx.contents.update(a.id, { content: { nope: 1 } }, ACTOR))).toBe('CMS_CONTENT_SCHEMA_INVALID')
    expect((await ctx.contents.reorder(block.id, [b.id, a.id], ACTOR)).items[0]).toEqual({ id: b.id, displayOrder: 0 })
    expect(await ctx.contents.remove(a.id, ACTOR)).toEqual({ id: a.id })
    expect(await errorCodeOf(ctx.contents.remove(a.id, ACTOR))).toBe('CMS_CONTENT_NOT_FOUND')
    expect(await errorCodeOf(ctx.contents.create('00000000-0000-4000-8000-000000000000', { contentType: 'heading', content: {} }, ACTOR))).toBe(
      'CMS_BLOCK_NOT_FOUND',
    )
  })

  it('maxContents của block → CMS_BLOCK_CONTENT_LIMIT', async () => {
    const { coreBlockTypes, coreContentTypes } = await import('@mini-cms/contracts')
    const ctx = buildContext({
      options: {
        registry: {
          contentTypes: coreContentTypes,
          blockTypes: [...coreBlockTypes, { type: 'single', label: { vi: 'Một' }, allowedContentTypes: ['heading'], maxContents: 1 }],
        },
      },
    })
    const { block } = await blockIn('single', ctx)
    await ctx.contents.create(block.id, { contentType: 'heading', content: { text: { vi: 'a', en: 'a' } } }, ACTOR)
    expect(
      await errorCodeOf(ctx.contents.create(block.id, { contentType: 'heading', content: { text: { vi: 'b', en: 'b' } } }, ACTOR)),
    ).toBe('CMS_BLOCK_CONTENT_LIMIT')
  })
})
