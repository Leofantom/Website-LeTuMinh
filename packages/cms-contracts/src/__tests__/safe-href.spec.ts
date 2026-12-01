import { describe, expect, it } from 'vitest'
import { isSafeHref, optionalSafeHref, safeHref } from '../safe-href'

describe('isSafeHref', () => {
  it.each([
    'javascript:alert(1)',
    ' JaVaScRiPt:alert(1)',
    'java\tscript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>',
    'vbscript:msgbox(1)',
    '\u0000javascript:x',
  ])('CT-06: chặn %j', (value) => {
    expect(isSafeHref(value)).toBe(false)
  })

  it.each(['/register', 'https://example.com', 'mailto:a@b.com', 'tel:+84123', '#faq', '?q=1'])(
    'cho phép %j',
    (value) => {
      expect(isSafeHref(value)).toBe(true)
    },
  )
})

describe('safeHref()', () => {
  it('bắt buộc, trim, chặn scheme nguy hiểm', () => {
    expect(safeHref().parse('  /a  ')).toBe('/a')
    expect(safeHref().safeParse('').success).toBe(false)
    expect(safeHref().safeParse('javascript:x').success).toBe(false)
  })

  it('giới hạn 2048 ký tự', () => {
    expect(safeHref().safeParse(`/${'a'.repeat(2048)}`).success).toBe(false)
  })
})

describe('optionalSafeHref()', () => {
  it('rỗng/null/undefined → undefined, giá trị xấu → lỗi', () => {
    expect(optionalSafeHref().parse(undefined)).toBeUndefined()
    expect(optionalSafeHref().parse(null)).toBeUndefined()
    expect(optionalSafeHref().parse('  ')).toBeUndefined()
    expect(optionalSafeHref().parse('/ok')).toBe('/ok')
    expect(optionalSafeHref().safeParse('data:x').success).toBe(false)
  })
})
