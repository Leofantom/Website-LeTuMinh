import { describe, expect, it } from 'vitest'
import { resolveCmsOptions } from '../../config/options'
import { TEST_SECRET } from '../../__tests__/helpers'
import { HtmlSanitizer, stripPresignedQueryParams } from '../html-sanitizer'

const sanitizer = new HtmlSanitizer(resolveCmsOptions({ preview: { secret: TEST_SECRET } }))

describe('HtmlSanitizer.sanitize', () => {
  it('CO-03: loại <script>, onerror, iframe javascript:', () => {
    const out = sanitizer.sanitize(
      '<p onclick="x()">Hi</p><script>alert(1)</script><img src="x.png" onerror="alert(1)"><iframe src="javascript:alert(1)"></iframe>',
    )
    expect(out).not.toMatch(/script/i)
    expect(out).not.toMatch(/onerror|onclick/i)
    expect(out).not.toMatch(/iframe/i)
    expect(out).toContain('<p>Hi</p>')
  })

  it('giữ định dạng khi dán: style, span, bảng, danh sách, heading', () => {
    const html =
      '<h2>T</h2><p><span style="color: red; font-weight: bold">x</span></p><ul><li>a</li></ul><table><tbody><tr><td>c</td></tr></tbody></table>'
    expect(sanitizer.sanitize(html)).toBe(html)
  })

  it('link javascript: bị bỏ href; link target=_blank được thêm rel an toàn', () => {
    expect(sanitizer.sanitize('<a href="javascript:alert(1)">x</a>')).toBe('<a>x</a>')
    expect(sanitizer.sanitize('<a href="https://a.com" target="_blank">x</a>')).toBe(
      '<a href="https://a.com" target="_blank" rel="noopener noreferrer">x</a>',
    )
  })

  it('iframe chỉ cho phép host trong allowlist (YouTube, Vimeo)', () => {
    expect(sanitizer.sanitize('<iframe src="https://www.youtube.com/embed/abc"></iframe>')).toContain('youtube.com/embed/abc')
    expect(sanitizer.sanitize('<iframe src="https://evil.com/x"></iframe>')).toBe('')
  })

  it('CO-04: bỏ query presigned khỏi <img src>', () => {
    const out = sanitizer.sanitize(
      '<img src="https://s3.test/cms/content/a.webp?X-Amz-Algorithm=AWS4&X-Amz-Signature=abc" alt="a">',
    )
    expect(out).toBe('<img src="https://s3.test/cms/content/a.webp" alt="a">')
  })

  it('chuỗi rỗng / không phải chuỗi giữ nguyên an toàn', () => {
    expect(sanitizer.sanitize('')).toBe('')
  })
})

describe('stripPresignedQueryParams', () => {
  it('giữ nguyên URL không presigned', () => {
    expect(stripPresignedQueryParams('<img src="https://a.com/x.png?v=1">')).toBe('<img src="https://a.com/x.png?v=1">')
  })
})

describe('HtmlSanitizer.sanitizeSvg', () => {
  it('loại script và handler trong SVG', () => {
    const out = sanitizer.sanitizeSvg('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script><rect width="1" height="1"/></svg>')
    expect(out).not.toMatch(/script|onload/i)
    expect(out).toContain('<rect')
  })
})
