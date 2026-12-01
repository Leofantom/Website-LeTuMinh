import { describe, expect, it, vi } from 'vitest'

// Giả lập môi trường DOM mà DOMPurify chạy sai (trả nguyên input) — từng gặp với happy-dom.
vi.mock('dompurify', () => ({
  default: { isSupported: true, sanitize: (html: string) => html },
}))

describe('sanitizeForRender — fail-closed', () => {
  it('DOMPurify không lọc được → escape toàn bộ thay vì render HTML chưa lọc', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { sanitizeForRender } = await import('../sanitize-for-render')
    expect(sanitizeForRender('<img src=x onerror="alert(1)">')).toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;')
    expect(warn).toHaveBeenCalledOnce()
  })
})
