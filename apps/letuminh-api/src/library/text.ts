/** Text helpers for library entries (server side, on HTML that has already been sanitized). */

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' }

export const decodeEntities = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1]?.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : m
    }
    return ENTITIES[e.toLowerCase()] ?? m
  })

/** Plain text of an HTML fragment; block ends and <br> become spaces. */
export const plainText = (html: string) =>
  decodeEntities(html.replace(/<(br|\/p|\/h\d|\/li|\/div|\/blockquote|\/figcaption)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()

/** Vietnamese-aware URL slug: "Đàn sếu trắng" → "dan-seu-trang". */
export const slugify = (s: string) =>
  s
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90)
    .replace(/-+$/, '')

export const readingMinutes = (html: string) => Math.max(1, Math.round(plainText(html).split(' ').filter(Boolean).length / 220))

/** First ~260 characters of the article, cut at a word. */
export const autoExcerpt = (html: string) => {
  const first = plainText(html)
  return first.length > 260 ? `${first.slice(0, 260).replace(/\s+\S*$/, '')}…` : first
}

const BLOCK = /<(p|div|h[1-6]|blockquote|li)\b[^>]*>([\s\S]*?)<\/\1>/gi
const BR = /<br\s*\/?>/i
const isBlank = (line: string) => !decodeEntities(line.replace(/<[^>]+>/g, '')).trim()

/**
 * A poem is stored as one <p> per stanza with <br> between lines. Accepts what the editor produces:
 * Enter = new line, an empty line = new stanza; also paragraphs as stanzas, and text pasted from Word
 * (one paragraph per line, empty paragraphs between stanzas).
 */
export const normalizePoemHtml = (html: string) => {
  const blocks: string[][] = []
  let rest = html
  for (const m of html.matchAll(BLOCK)) {
    blocks.push(m[2]!.split(new RegExp(BR, 'gi')).map((l) => l.trim()))
    rest = rest.replace(m[0], '')
  }
  if (!blocks.length && rest.trim()) blocks.push(rest.split(new RegExp(BR, 'gi')).map((l) => l.trim()))
  const onePerBlock = blocks.every((b) => b.filter((l) => !isBlank(l)).length <= 1)
  const lineMode = onePerBlock && blocks.some((b) => b.every(isBlank))
  const stanzas: string[][] = []
  let cur: string[] = []
  const flush = () => {
    if (cur.length) stanzas.push(cur)
    cur = []
  }
  for (const b of blocks) {
    for (const line of b) {
      if (isBlank(line)) flush()
      else cur.push(line)
    }
    if (!lineMode) flush()
  }
  flush()
  return stanzas.map((s) => `<p>${s.join('<br>')}</p>`).join('\n')
}

/** Lines of each stanza as HTML fragments. */
export const poemStanzas = (html: string) =>
  [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => m[1]!.split(new RegExp(BR, 'gi')).map((l) => l.trim()).filter((l) => !isBlank(l)))
