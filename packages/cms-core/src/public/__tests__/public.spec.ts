import { afterEach, describe, expect, it, vi } from 'vitest'
import { ACTOR, buildContext, errorCodeOf, type TestContext } from '../../__tests__/helpers'

afterEach(() => vi.useRealTimers())

const seedPage = async (ctx: TestContext) => {
  const page = await ctx.pages.create(
    { title: { vi: 'Trang chủ', en: 'Home' }, slug: 'trang-chu', metaDescription: { vi: 'Mô tả', en: 'Desc' }, ogImageKey: 'cms/og/og.webp' },
    ACTOR,
  )
  const hero = await ctx.blocks.create(page.id, { blockKey: 'hero', blockType: 'hero_banner', label: { vi: 'Banner', en: 'Banner' } }, ACTOR)
  const hidden = await ctx.blocks.create(
    page.id,
    { blockKey: 'hidden', blockType: 'rich_text_section', label: { vi: 'Ẩn', en: 'Hidden' }, isVisible: false },
    ACTOR,
  )
  await ctx.contents.create(hero.id, { contentType: 'image', content: { key: 'cms/banner/a.webp', alt: { vi: 'Ảnh', en: 'Img' } } }, ACTOR)
  await ctx.contents.create(
    hero.id,
    { contentType: 'rich_text', content: { html: { vi: '<p><img src="https://old-host/cms/content/x.webp?X-Amz-Signature=1"></p>', en: '<p>en</p>' } } },
    ACTOR,
  )
  await ctx.contents.create(hidden.id, { contentType: 'heading', content: { text: { vi: 'h', en: 'h' } } }, ACTOR)
  return { page, hero, hidden }
}

describe('PublicPagesService.getPublishedPage', () => {
  it('PB-01: trang draft → 404', async () => {
    const ctx = buildContext()
    await seedPage(ctx)
    expect(await errorCodeOf(ctx.publicPages.getPublishedPage('trang-chu'))).toBe('CMS_PAGE_NOT_FOUND')
    expect(await errorCodeOf(ctx.publicPages.getPublishedPage('khong-co'))).toBe('CMS_PAGE_NOT_FOUND')
  })

  it('PB-02: chỉ block hiển thị, đúng thứ tự, ảnh có url, html được refresh src', async () => {
    const ctx = buildContext()
    const { page } = await seedPage(ctx)
    await ctx.pages.transition(page.id, 'publish', ACTOR)
    const result = await ctx.publicPages.getPublishedPage('trang-chu')
    expect(result).toEqual({
      slug: 'trang-chu',
      title: { vi: 'Trang chủ', en: 'Home' },
      metaDescription: { vi: 'Mô tả', en: 'Desc' },
      ogImageUrl: 'https://cdn.test/cms/og/og.webp',
      blocks: [
        {
          blockKey: 'hero',
          blockType: 'hero_banner',
          label: { vi: 'Banner', en: 'Banner' },
          icon: null,
          groupKeys: [],
          isFeatured: false,
          contents: [
            { contentType: 'image', content: { key: 'cms/banner/a.webp', url: 'https://cdn.test/cms/banner/a.webp', alt: { vi: 'Ảnh', en: 'Img' } } },
            { contentType: 'rich_text', content: { html: { vi: '<p><img src="https://cdn.test/cms/content/x.webp"></p>', en: '<p>en</p>' } } },
          ],
        },
      ],
    })
  })

  it('PB-03: lần 2 lấy từ cache, không query DB', async () => {
    const ctx = buildContext()
    const { page } = await seedPage(ctx)
    await ctx.pages.transition(page.id, 'publish', ACTOR)
    await ctx.publicPages.getPublishedPage('trang-chu')
    const spy = vi.spyOn(ctx.prisma.cmsPage, 'findUnique')
    await ctx.publicPages.getPublishedPage('trang-chu')
    expect(spy).not.toHaveBeenCalled()
  })

  it('PB-04: cache lỗi vẫn trả dữ liệu từ DB', async () => {
    const ctx = buildContext()
    const { page } = await seedPage(ctx)
    await ctx.pages.transition(page.id, 'publish', ACTOR)
    vi.spyOn(ctx.cacheAdapter, 'get').mockRejectedValue(new Error('down'))
    vi.spyOn(ctx.cache['logger'], 'warn').mockImplementation(() => undefined)
    await expect(ctx.publicPages.getPublishedPage('trang-chu')).resolves.toMatchObject({ slug: 'trang-chu' })
  })

  it('PB-05: cấu trúc field trùng PublicCmsPage của Musica (bỏ qua field bổ sung `url`)', async () => {
    const ctx = buildContext()
    const { page } = await seedPage(ctx)
    await ctx.pages.transition(page.id, 'publish', ACTOR)
    const result = await ctx.publicPages.getPublishedPage('trang-chu')
    // Interface Musica: musica-api/src/modules/cms/utils/build-public-page-tree.ts
    expect(Object.keys(result).sort()).toEqual(['blocks', 'metaDescription', 'ogImageUrl', 'slug', 'title'])
    expect(Object.keys(result.blocks[0]!).sort()).toEqual(['blockKey', 'blockType', 'contents', 'groupKeys', 'icon', 'isFeatured', 'label'])
    expect(Object.keys(result.blocks[0]!.contents[0]!).sort()).toEqual(['content', 'contentType'])
  })
})

describe('Preview', () => {
  it('PV-01: token đúng → thấy cả block ẩn của trang draft', async () => {
    const ctx = buildContext()
    const { page } = await seedPage(ctx)
    const { token, previewPath } = ctx.preview.issue(page)
    expect(previewPath).toBe(`/cms/pages/trang-chu/preview?token=${token}`)
    const result = await ctx.publicPages.getPreviewPage('trang-chu', token)
    expect(result.blocks.map((b) => b.blockKey)).toEqual(['hero', 'hidden'])
  })

  it('PV-02: token của trang A dùng cho trang B → 401', async () => {
    const ctx = buildContext()
    const { page } = await seedPage(ctx)
    await ctx.pages.create({ title: { vi: 'B', en: 'B' }, slug: 'trang-b' }, ACTOR)
    const { token } = ctx.preview.issue(page)
    expect(await errorCodeOf(ctx.publicPages.getPreviewPage('trang-b', token))).toBe('CMS_PREVIEW_TOKEN_EXPIRED')
  })

  it('PV-03: token hết hạn hoặc sai chữ ký → 401', async () => {
    const ctx = buildContext({ options: { preview: { secret: 'p'.repeat(32), ttlSeconds: 60 } } })
    const { page } = await seedPage(ctx)
    vi.useFakeTimers({ now: Date.now() })
    const { token } = ctx.preview.issue(page)
    vi.advanceTimersByTime(61_000)
    expect(await errorCodeOf(ctx.publicPages.getPreviewPage('trang-chu', token))).toBe('CMS_PREVIEW_TOKEN_EXPIRED')
    vi.useRealTimers()
    expect(await errorCodeOf(ctx.publicPages.getPreviewPage('trang-chu', `${ctx.preview.issue(page).token}x`))).toBe(
      'CMS_PREVIEW_TOKEN_EXPIRED',
    )
  })
})
