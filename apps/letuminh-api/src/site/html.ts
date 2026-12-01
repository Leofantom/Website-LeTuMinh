const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c] as string)
/** Escaped text where editor line breaks become <br>. */
export const lines = (s: string) => esc(s.trim()).replace(/\r?\n/g, '<br>')

export const linkAttrs = (href: unknown) => {
  const url = String(href || '#')
  return `href="${esc(url)}"${/^https?:\/\//i.test(url) ? ' target="_blank" rel="noopener"' : ''}`
}

/** JSON that is safe inside a <script> element. */
export const jsonScript = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')
