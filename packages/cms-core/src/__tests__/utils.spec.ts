import { describe, expect, it } from 'vitest'
import { computeDiff } from '../audit/diff'
import { nextPageStatus } from '../pages/page-state'
import { slugify, uniqueSlug } from '../pages/slug'
import { assertSameIds } from '../reorder/reorder'
import { mapAtPaths, siblingNameFor } from '../registry/field-path'
import { errorCodeOf } from './helpers'

const run = (fn: () => unknown) => errorCodeOf(Promise.resolve().then(fn))

describe('slugify / uniqueSlug', () => {
  it('PG-01: bỏ dấu tiếng Việt, đ → d, gộp ký tự đặc biệt', () => {
    expect(slugify('Giới thiệu Công ty')).toBe('gioi-thieu-cong-ty')
    expect(slugify('  Đường dẫn -- Mới!! ')).toBe('duong-dan-moi')
    expect(slugify('***')).toBe('page')
  })

  it('cắt tối đa 200 ký tự, không kết thúc bằng "-"', () => {
    const s = slugify(`${'a'.repeat(199)} b`)
    expect(s.length).toBeLessThanOrEqual(200)
    expect(s.endsWith('-')).toBe(false)
  })

  it('PG-02: trùng → hậu tố -2, -3', async () => {
    const taken = new Set(['gioi-thieu', 'gioi-thieu-2'])
    expect(await uniqueSlug('gioi-thieu', async (s) => taken.has(s))).toBe('gioi-thieu-3')
    expect(await uniqueSlug('moi', async () => false)).toBe('moi')
  })
})

describe('nextPageStatus', () => {
  it.each([
    ['draft', 'publish', 'published'],
    ['archived', 'publish', 'published'],
    ['published', 'unpublish', 'draft'],
    ['draft', 'archive', 'archived'],
    ['published', 'archive', 'archived'],
  ] as const)('%s --%s--> %s', (from, action, to) => {
    expect(nextPageStatus(from, action)).toBe(to)
  })

  it.each([
    ['published', 'publish'],
    ['draft', 'unpublish'],
    ['archived', 'unpublish'],
    ['archived', 'archive'],
  ] as const)('PG-07: %s --%s--> lỗi CMS_PAGE_INVALID_TRANSITION', async (from, action) => {
    expect(await run(() => nextPageStatus(from, action))).toBe('CMS_PAGE_INVALID_TRANSITION')
  })
})

describe('assertSameIds', () => {
  const ids = ['a', 'b', 'c']
  it('BL-06: thiếu / thừa / trùng id → CMS_REORDER_MISMATCH', async () => {
    expect(await run(() => assertSameIds(ids, ['a', 'b']))).toBe('CMS_REORDER_MISMATCH')
    expect(await run(() => assertSameIds(ids, ['a', 'b', 'c', 'd']))).toBe('CMS_REORDER_MISMATCH')
    expect(await run(() => assertSameIds(ids, ['a', 'b', 'b']))).toBe('CMS_REORDER_MISMATCH')
    expect(await run(() => assertSameIds(ids, ['a', 'b', 'x']))).toBe('CMS_REORDER_MISMATCH')
  })

  it('hợp lệ khi đúng và đủ', () => {
    expect(() => assertSameIds(ids, ['c', 'a', 'b'])).not.toThrow()
  })
})

describe('computeDiff', () => {
  it('chỉ giữ field thay đổi, so sánh sâu JSON', () => {
    expect(
      computeDiff({ a: 1, b: { x: [1, 2] }, c: 'same' }, { a: 2, b: { x: [1, 2] }, c: 'same' }),
    ).toEqual({ before: { a: 1 }, after: { a: 2 } })
  })

  it('không đổi gì → null', () => {
    expect(computeDiff({ a: { b: 1 } }, { a: { b: 1 } })).toBeNull()
  })

  it('field mới / field bị xoá', () => {
    expect(computeDiff({ a: 1 }, { a: 1, b: 2 })).toEqual({ before: { b: null }, after: { b: 2 } })
  })

  it('Date được so sánh theo giá trị', () => {
    expect(computeDiff({ d: new Date(1) }, { d: new Date(1) })).toBeNull()
  })
})

describe('field-path', () => {
  it('mapAtPaths đổi giá trị theo path có *', () => {
    const input = { html: { vi: 'a', en: 'b' }, items: [{ body: 'x' }, { body: 'y' }] }
    const out = mapAtPaths(input, ['html', 'items.*.body'], (v) =>
      typeof v === 'string' ? v.toUpperCase() : Object.fromEntries(Object.entries(v as Record<string, string>).map(([k, s]) => [k, s.toUpperCase()])),
    )
    expect(out).toEqual({ html: { vi: 'A', en: 'B' }, items: [{ body: 'X' }, { body: 'Y' }] })
    expect(input.html.vi).toBe('a')
  })

  it('path không tồn tại → bỏ qua', () => {
    expect(mapAtPaths({ a: 1 }, ['b.c', 'a.x'], () => 'z')).toEqual({ a: 1 })
  })

  it('siblingNameFor: key → url, imageKey → imageUrl, khác → <name>Url', () => {
    expect(siblingNameFor('key')).toBe('url')
    expect(siblingNameFor('imageKey')).toBe('imageUrl')
    expect(siblingNameFor('logo')).toBe('logoUrl')
  })
})
