import { describe, expect, it } from 'vitest'
import { CMS_ERROR_HTTP_STATUS, cmsHttpStatusOf } from '../errors'
import { createCmsInputSchemas, SLUG_PATTERN } from '../inputs'
import { createLocaleHelpers } from '../locale'

describe('CMS_ERROR_HTTP_STATUS', () => {
  it.each([
    ['CMS_VALIDATION_FAILED', 400],
    ['CMS_INVALID_BLOCK_TYPE', 400],
    ['CMS_CONTENT_TYPE_NOT_ALLOWED', 400],
    ['CMS_CONTENT_SCHEMA_INVALID', 400],
    ['CMS_ICON_INVALID', 400],
    ['CMS_REORDER_MISMATCH', 400],
    ['CMS_MEDIA_TYPE_NOT_ALLOWED', 400],
    ['CMS_MEDIA_PRESET_INVALID', 400],
    ['CMS_MEDIA_KEY_INVALID', 400],
    ['CMS_UNAUTHENTICATED', 401],
    ['CMS_PREVIEW_TOKEN_EXPIRED', 401],
    ['CMS_FORBIDDEN', 403],
    ['CMS_PAGE_FIXED', 403],
    ['CMS_PAGE_NOT_FOUND', 404],
    ['CMS_BLOCK_NOT_FOUND', 404],
    ['CMS_CONTENT_NOT_FOUND', 404],
    ['CMS_MEDIA_NOT_FOUND', 404],
    ['CMS_SLUG_TAKEN', 409],
    ['CMS_BLOCK_KEY_TAKEN', 409],
    ['CMS_PAGE_MUST_UNPUBLISH_FIRST', 409],
    ['CMS_PAGE_INVALID_TRANSITION', 409],
    ['CMS_BLOCK_CONTENT_LIMIT', 409],
    ['CMS_MEDIA_TOO_LARGE', 413],
    ['CMS_MEDIA_PRESIGN_FAILED', 502],
    ['CMS_MEDIA_RESIZE_UPLOAD_FAILED', 502],
    ['CMS_INTERNAL_ERROR', 500],
  ] as const)('%s → %d', (code, status) => {
    expect(CMS_ERROR_HTTP_STATUS[code]).toBe(status)
    expect(cmsHttpStatusOf(code)).toBe(status)
  })

  it('mã lạ → 500', () => {
    expect(cmsHttpStatusOf('UNKNOWN')).toBe(500)
  })
})

describe('createCmsInputSchemas', () => {
  const s = createCmsInputSchemas(createLocaleHelpers({ locales: ['vi', 'en'], defaultLocale: 'vi' }), {
    mediaPresets: ['banner', 'content'],
  })

  it('SLUG_PATTERN', () => {
    expect(SLUG_PATTERN.test('gioi-thieu-2')).toBe(true)
    expect(SLUG_PATTERN.test('Gioi Thieu')).toBe(false)
    expect(SLUG_PATTERN.test('-a')).toBe(false)
  })

  it('createPage: title chuỗi hoặc object, slug tuỳ chọn hợp lệ', () => {
    expect(s.createPage.parse({ title: 'Trang' })).toEqual({ title: { vi: 'Trang', en: 'Trang' } })
    expect(s.createPage.safeParse({ title: 'x', slug: 'Bad Slug' }).success).toBe(false)
    expect(s.createPage.safeParse({ title: '' }).success).toBe(false)
    expect(s.createPage.safeParse({ title: 'a'.repeat(451) }).success).toBe(false)
  })

  it('listPagesQuery: ép kiểu số, giới hạn 1..100', () => {
    expect(s.listPagesQuery.parse({ page: '2', limit: '5' })).toMatchObject({ page: 2, limit: 5 })
    expect(s.listPagesQuery.parse({})).toMatchObject({ page: 1, limit: 20 })
    expect(s.listPagesQuery.safeParse({ limit: '101' }).success).toBe(false)
    expect(s.listPagesQuery.safeParse({ status: 'deleted' }).success).toBe(false)
  })

  it('BL-01: blockKey áp regex cho cả create và update', () => {
    const base = { blockType: 'hero_banner', label: 'Banner' }
    expect(s.createBlock.safeParse({ ...base, blockKey: 'Hero Banner' }).success).toBe(false)
    expect(s.createBlock.safeParse({ ...base, blockKey: 'hero' }).success).toBe(true)
    expect(s.updateBlock.safeParse({ blockKey: 'Hero Banner' }).success).toBe(false)
  })

  it('reorder: mảng uuid không rỗng', () => {
    expect(s.reorder.safeParse({ order: [] }).success).toBe(false)
    expect(s.reorder.safeParse({ order: ['x'] }).success).toBe(false)
    expect(s.reorder.safeParse({ order: ['3f2a6c1e-8b7d-4c2a-9f1e-2d3c4b5a6f70'] }).success).toBe(true)
  })

  it('presignMedia: preset phải thuộc danh sách', () => {
    expect(s.presignMedia.safeParse({ fileName: 'a.png', contentType: 'image/png', preset: 'og' }).success).toBe(false)
    expect(s.presignMedia.safeParse({ fileName: 'a.png', contentType: 'image/png', preset: 'banner' }).success).toBe(
      true,
    )
  })

  it('createContent: content phải là object', () => {
    expect(s.createContent.safeParse({ contentType: 'heading', content: 'x' }).success).toBe(false)
    expect(s.createContent.safeParse({ contentType: 'heading', content: {} }).success).toBe(true)
  })
})
