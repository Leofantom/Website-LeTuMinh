import { describe, expect, it } from 'vitest'
import { createLocaleHelpers } from '../locale'

const t2 = createLocaleHelpers({ locales: ['vi', 'en'], defaultLocale: 'vi' })
const t3 = createLocaleHelpers({ locales: ['vi', 'en', 'ja'], defaultLocale: 'vi' })

describe('createLocaleHelpers', () => {
  it('throw khi defaultLocale không thuộc locales', () => {
    expect(() => createLocaleHelpers({ locales: ['vi'], defaultLocale: 'en' })).toThrow(/defaultLocale/)
  })

  describe('text()', () => {
    it('CT-01: bắt buộc đủ mọi locale', () => {
      const r = t2.text(10).safeParse({ vi: 'a', en: '' })
      expect(r.success).toBe(false)
      expect(r.error?.issues[0]?.path).toEqual(['en'])
    })

    it('chấp nhận khi đủ locale, cắt bỏ key lạ', () => {
      expect(t2.text(10).parse({ vi: 'a', en: 'b', fr: 'x' })).toEqual({ vi: 'a', en: 'b' })
    })

    it('chặn vượt max', () => {
      expect(t2.text(3).safeParse({ vi: 'abcd', en: 'a' }).success).toBe(false)
    })
  })

  describe('flexible()', () => {
    it('CT-02: thiếu locale được điền từ locale có giá trị', () => {
      expect(t2.flexible().parse({ vi: '', en: 'B' })).toEqual({ vi: 'B', en: 'B' })
    })

    it('CT-03: 3 locale, thiếu ja → lấy từ defaultLocale', () => {
      expect(t3.flexible().parse({ vi: 'A', en: 'B' })).toEqual({ vi: 'A', en: 'B', ja: 'A' })
    })

    it('rỗng toàn bộ → lỗi', () => {
      expect(t2.flexible().safeParse({ vi: ' ', en: '' }).success).toBe(false)
    })

    it('chặn vượt max', () => {
      expect(t2.flexible(2).safeParse({ vi: 'abc' }).success).toBe(false)
    })
  })

  describe('optional()', () => {
    it('undefined/null/rỗng → undefined', () => {
      expect(t2.optional().parse(undefined)).toBeUndefined()
      expect(t2.optional().parse(null)).toBeUndefined()
      expect(t2.optional().parse({ vi: '', en: ' ' })).toBeUndefined()
    })

    it('có một locale → điền các locale còn lại', () => {
      expect(t2.optional().parse({ en: 'Hi' })).toEqual({ vi: 'Hi', en: 'Hi' })
    })
  })

  describe('html()', () => {
    it('bắt buộc đủ locale, không giới hạn độ dài', () => {
      expect(t2.html().parse({ vi: '<p>a</p>', en: '<p>b</p>' })).toEqual({ vi: '<p>a</p>', en: '<p>b</p>' })
      expect(t2.html().safeParse({ vi: '<p>a</p>' }).success).toBe(false)
    })
  })

  describe('icon()', () => {
    it('không cấu hình iconKeys → chấp nhận key dạng kebab tối đa 64 ký tự', () => {
      expect(t2.icon().safeParse('music-note').success).toBe(true)
      expect(t2.icon().safeParse('Bad Icon').success).toBe(false)
      expect(t2.icon().safeParse('a'.repeat(65)).success).toBe(false)
    })

    it('có iconKeys → chỉ chấp nhận trong danh sách', () => {
      const t = createLocaleHelpers({ locales: ['vi'], defaultLocale: 'vi', iconKeys: ['music'] })
      expect(t.icon().safeParse('music').success).toBe(true)
      expect(t.icon().safeParse('shield').success).toBe(false)
    })
  })

  describe('localizedInput()', () => {
    it('nhận chuỗi → áp cho mọi locale (tương thích Musica)', () => {
      expect(t2.localizedInput({ max: 10 }).parse('Trang chủ')).toEqual({ vi: 'Trang chủ', en: 'Trang chủ' })
    })

    it('nhận object thiếu locale → điền fallback', () => {
      expect(t2.localizedInput().parse({ vi: 'A' })).toEqual({ vi: 'A', en: 'A' })
    })

    it('required + rỗng → lỗi; không required + rỗng → null', () => {
      expect(t2.localizedInput({ required: true }).safeParse('').success).toBe(false)
      expect(t2.localizedInput({ required: false }).parse('')).toBeNull()
    })

    it('vượt max ở một locale → lỗi', () => {
      expect(t2.localizedInput({ max: 3 }).safeParse({ vi: 'abcd', en: 'a' }).success).toBe(false)
    })
  })
})
