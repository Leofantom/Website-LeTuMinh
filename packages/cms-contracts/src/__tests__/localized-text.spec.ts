import { describe, expect, it } from 'vitest'
import { parseLocalizedText, pickText, serializeLocalizedText } from '../localized-text'

const L = ['vi', 'en'] as const

describe('parseLocalizedText', () => {
  it('CT-04: chuỗi thường → cùng giá trị cho mọi locale', () => {
    expect(parseLocalizedText('Xin chào', L)).toEqual({ vi: 'Xin chào', en: 'Xin chào' })
  })

  it('CT-05: JSON-string → object theo locale', () => {
    expect(parseLocalizedText('{"vi":"A","en":"B"}', L)).toEqual({ vi: 'A', en: 'B' })
  })

  it('JSON thiếu locale → chuỗi rỗng cho locale thiếu', () => {
    expect(parseLocalizedText('{"vi":"A"}', L)).toEqual({ vi: 'A', en: '' })
  })

  it('null/undefined/rỗng → mọi locale rỗng', () => {
    expect(parseLocalizedText(null, L)).toEqual({ vi: '', en: '' })
    expect(parseLocalizedText(undefined, L)).toEqual({ vi: '', en: '' })
  })

  it('JSON không phải object locale (mảng, số) → coi là chuỗi thường', () => {
    expect(parseLocalizedText('[1,2]', L)).toEqual({ vi: '[1,2]', en: '[1,2]' })
    expect(parseLocalizedText('42', L)).toEqual({ vi: '42', en: '42' })
  })
})

describe('serializeLocalizedText', () => {
  it('ghi JSON theo thứ tự locales, bỏ key lạ', () => {
    expect(serializeLocalizedText({ en: 'B', vi: 'A', fr: 'x' }, L)).toBe('{"vi":"A","en":"B"}')
  })

  it('round-trip với parse', () => {
    const v = { vi: 'Trang "chủ"', en: 'Home' }
    expect(parseLocalizedText(serializeLocalizedText(v, L), L)).toEqual(v)
  })
})

describe('pickText', () => {
  it('SD-04: locale rỗng → fallback', () => {
    expect(pickText({ vi: 'A', en: '' }, 'en', 'vi')).toBe('A')
  })

  it('lấy đúng locale khi có', () => {
    expect(pickText({ vi: 'A', en: 'B' }, 'en', 'vi')).toBe('B')
  })

  it('không có cả locale lẫn fallback → giá trị đầu tiên khác rỗng', () => {
    expect(pickText({ vi: '', en: '', ja: 'C' }, 'en', 'vi')).toBe('C')
  })

  it('null/undefined → chuỗi rỗng', () => {
    expect(pickText(null, 'vi')).toBe('')
    expect(pickText(undefined, 'vi')).toBe('')
  })
})
