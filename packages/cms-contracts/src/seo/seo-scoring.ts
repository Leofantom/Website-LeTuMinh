export interface SeoInput {
  mainKeyword: string
  secondaryKeyword?: string
  title: string
  meta: string
  url: string
  contentHtml: string
  pageH1?: string
}

export type SeoStatus = 'green' | 'orange' | 'red'
export type SeoGroup = 'good' | 'warning' | 'bad'

export interface SeoCheckItem {
  id: number
  name: string
  status: SeoStatus
  points: number
  maxPoints: number
  message: string
  group: SeoGroup
}

export interface SeoStats {
  wordCount: number
  keywordCount: number
  keywordDensity: number
  headingCount: number
  imageCount: number
  linkCount: number
}

export interface SeoResult {
  score: number
  noData?: boolean
  remark: {
    level: SeoGroup
    text: string
  }
  checks: SeoCheckItem[]
  goodChecks: SeoCheckItem[]
  warningChecks: SeoCheckItem[]
  badChecks: SeoCheckItem[]
  stats: SeoStats
}

interface ParsedHtmlSnapshot {
  text: string
  h1Texts: string[]
  h2Texts: string[]
  imageAlts: string[]
  linkHrefs: string[]
}

const BLOCK_CLOSE_TAG = /<\/(p|div|h[1-6]|li|ul|ol|blockquote|td|th|tr|table|section|article|figure|figcaption|pre|header|footer)>/gi
const VOID_BREAK_TAG = /<(br|hr)\b[^>]*>/gi

const addBlockSpacing = (html: string): string =>
  html.replace(VOID_BREAK_TAG, ' $& ').replace(BLOCK_CLOSE_TAG, '$& ')

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const stripTags = (html: string): string => {
  if (typeof document !== 'undefined') {
    const tmp = document.createElement('div')
    tmp.innerHTML = html || ''
    return tmp.textContent || tmp.innerText || ''
  }
  return (html || '').replace(/<[^>]*>/g, ' ')
}

const readAttr = (tagAttrs: string, name: string): string => {
  const rx = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')
  const match = rx.exec(tagAttrs)
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').trim()
}

const parseHtmlSnapshot = (html: string): ParsedHtmlSnapshot => {
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    return {
      text: (doc.body.textContent ?? '').trim(),
      h1Texts: Array.from(doc.querySelectorAll('h1')).map((el) => el.textContent ?? ''),
      h2Texts: Array.from(doc.querySelectorAll('h2')).map((el) => el.textContent ?? ''),
      imageAlts: Array.from(doc.querySelectorAll('img')).map((img) => img.getAttribute('alt') ?? ''),
      linkHrefs: Array.from(doc.querySelectorAll('a')).map((a) => a.getAttribute('href') ?? ''),
    }
  }

  const h1Texts = Array.from(html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)).map((m) => stripTags(m[1] ?? ''))
  const h2Texts = Array.from(html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)).map((m) => stripTags(m[1] ?? ''))
  const imageAlts = Array.from(html.matchAll(/<img\b([^>]*)>/gi)).map((m) => readAttr(m[1] ?? '', 'alt'))
  const linkHrefs = Array.from(html.matchAll(/<a\b([^>]*)>/gi)).map((m) => readAttr(m[1] ?? '', 'href'))

  return {
    text: stripTags(html).trim(),
    h1Texts,
    h2Texts,
    imageAlts,
    linkHrefs,
  }
}

const wordCount = (text?: string | null): number => {
  const cleaned = (text || '').replace(/\n/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  if (!cleaned) return 0
  return cleaned.split(/\s+/).length
}

const toLower = (text?: string | null): string => (text || '').toLowerCase().normalize('NFC')

const toGroup = (status: SeoStatus): SeoGroup => {
  if (status === 'green') return 'good'
  if (status === 'orange') return 'warning'
  return 'bad'
}

const checkItem = (id: number, name: string, status: SeoStatus, points: number, maxPoints: number, message: string): SeoCheckItem => ({
  id,
  name,
  status,
  points,
  maxPoints,
  message,
  group: toGroup(status),
})

const getScoreRemark = (score: number): { level: SeoGroup; text: string } => {
  if (score === 10) return { level: 'good', text: 'Thưa ngài Master of SEO, ngài thật vô song!' }
  if (score >= 8.5) return { level: 'good', text: 'Thật tuyệt! Bạn là cây bút xuất sắc đó' }
  if (score >= 5.0) return { level: 'warning', text: 'Ayoo, dành thời gian cải thiện thêm chút nữa nha' }
  if (score >= 2.25) return { level: 'bad', text: 'Úi, đừng publish bài viết này, hãy chỉnh sửa thêm' }
  return { level: 'bad', text: 'Ơ bạn ơi, viết lách như này có lỗi với tổ nghề đấy' }
}

const resolveDomain = (rawUrl: string): string => {
  if (!rawUrl) return ''
  try {
    return new URL(rawUrl).hostname
  } catch {
    try {
      return new URL(`http://${rawUrl}`).hostname
    } catch {
      return ''
    }
  }
}

/** Evaluates on-page SEO using the 13-criteria CheckSeoVn scoring engine (0–10.0 scale). */
export function scoreSeo(input: SeoInput): SeoResult {
  const kMain = toLower(input.mainKeyword?.trim())
  const kSub = toLower(input.secondaryKeyword?.trim())
  const title = (input.title || '').trim()
  const meta = (input.meta || '').trim()
  const url = (input.url || '').trim()
  const contentHtml = addBlockSpacing(input.contentHtml || '')
  const snapshot = parseHtmlSnapshot(contentHtml)
  const text = snapshot.text
  const isNoData = !kMain || !text

  const results: SeoCheckItem[] = []

  // 1) Main & secondary keyword standard: 3-5 words and < 20 chars (0.5)
  const mainWords = wordCount(kMain)
  const subWords = wordCount(kSub)
  const mainStd = mainWords >= 3 && mainWords <= 5 && kMain.length < 20
  const subStd = subWords >= 3 && subWords <= 5 && kSub.length < 20
  if (mainStd && subStd) {
    results.push(checkItem(1, 'Từ khóa chính/phụ', 'green', 0.5, 0.5, 'Từ khóa chính/phụ đạt chuẩn (3–5 từ, <20 ký tự)'))
  } else if (mainStd || subStd) {
    const msg = !subStd && subWords === 0 ? 'Nên có từ khoá phụ' : 'Nên chuẩn hóa từ khóa (3–5 từ, <20 ký tự)'
    results.push(checkItem(1, 'Từ khóa chính/phụ', 'orange', 0.25, 0.5, msg))
  } else {
    results.push(checkItem(1, 'Từ khóa chính/phụ', 'red', 0, 0.5, 'Từ khóa chính/phụ chưa đạt chuẩn (3–5 từ, <20 ký tự)'))
  }

  // 2) Title length (0.5)
  const titleLen = title.length
  if (titleLen === 0) results.push(checkItem(2, 'Độ dài tiêu đề', 'red', 0, 0.5, 'Chưa có tiêu đề'))
  else if (titleLen >= 30 && titleLen <= 60) results.push(checkItem(2, 'Độ dài tiêu đề', 'green', 0.5, 0.5, 'Độ dài tiêu đề tốt (30–60 ký tự)'))
  else if (titleLen >= 20 && titleLen <= 29) results.push(checkItem(2, 'Độ dài tiêu đề', 'orange', 0.25, 0.5, 'tiêu đề quá ngắn'))
  else if (titleLen < 20) results.push(checkItem(2, 'Độ dài tiêu đề', 'red', 0, 0.5, 'tiêu đề quá ngắn'))
  else if (titleLen <= 70) results.push(checkItem(2, 'Độ dài tiêu đề', 'orange', 0.25, 0.5, 'tiêu đề quá dài'))
  else results.push(checkItem(2, 'Độ dài tiêu đề', 'red', 0, 0.5, 'tiêu đề quá dài'))

  // 3) Meta description word count (0.5)
  const metaWords = wordCount(meta)
  if (metaWords >= 30 && metaWords <= 50) results.push(checkItem(3, 'Mô tả meta', 'green', 0.5, 0.5, 'Độ dài mô tả đạt yêu cầu (30–50 từ)'))
  else if (metaWords > 50) results.push(checkItem(3, 'Mô tả meta', 'red', 0, 0.5, 'Mô tả quá dài (>50 từ)'))
  else results.push(checkItem(3, 'Mô tả meta', 'red', 0, 0.5, 'Mô tả quá ngắn (<30 từ)'))

  // 4) Content word count (0.5)
  const words = wordCount(text)
  if (words >= 300 && words <= 1800) results.push(checkItem(4, 'Độ dài nội dung', 'green', 0.5, 0.5, 'Độ dài nội dung tốt (300–1800 từ)'))
  else if ((words >= 150 && words <= 299) || words > 1800) results.push(checkItem(4, 'Độ dài nội dung', 'orange', 0.25, 0.5, 'Nên điều chỉnh độ dài nội dung'))
  else results.push(checkItem(4, 'Độ dài nội dung', 'red', 0, 0.5, 'Nội dung quá ngắn'))

  // 5) Main keyword at start of title (1.0)
  const tl = toLower(title)
  if (kMain && tl.startsWith(kMain)) results.push(checkItem(5, 'Từ khóa ở đầu tiêu đề', 'green', 1.0, 1.0, 'Từ khóa chính nằm ngay đầu tiêu đề'))
  else if (kMain && tl.includes(kMain)) results.push(checkItem(5, 'Từ khóa ở đầu tiêu đề', 'orange', 0.5, 1.0, 'Nên đưa từ khóa chính lên đầu tiêu đề'))
  else results.push(checkItem(5, 'Từ khóa ở đầu tiêu đề', 'red', 0, 1.0, 'Tiêu đề không chứa từ khóa chính'))

  // 6) Keyword in meta description (0.5)
  const ml = toLower(meta)
  if (kMain && ml.includes(kMain)) results.push(checkItem(6, 'Từ khóa trong meta', 'green', 0.5, 0.5, 'Meta có từ khóa chính'))
  else if (kSub && ml.includes(kSub)) results.push(checkItem(6, 'Từ khóa trong meta', 'orange', 0.25, 0.5, 'Nên thêm từ khóa chính vào meta'))
  else results.push(checkItem(6, 'Từ khóa trong meta', 'red', 0, 0.5, 'Meta thiếu từ khóa chính'))

  // 7) H1 contains main keyword (1.0)
  const h1Texts = [...(input.pageH1?.trim() ? [input.pageH1.trim()] : []), ...snapshot.h1Texts]
  if (h1Texts.length === 0) results.push(checkItem(7, 'H1 chứa từ khóa', 'red', 0, 1.0, 'Không có H1 chứa từ khóa chính'))
  else if (kMain && h1Texts.some((h) => toLower(h).includes(kMain))) results.push(checkItem(7, 'H1 chứa từ khóa', 'green', 1.0, 1.0, 'Ít nhất một H1 chứa từ khóa chính'))
  else results.push(checkItem(7, 'H1 chứa từ khóa', 'orange', 0.5, 1.0, 'Nên thêm từ khóa chính vào H1'))

  // 8) First H2 contains main keyword (0.5, orange floor)
  const firstH2 = snapshot.h2Texts[0]
  if (firstH2 && kMain && toLower(firstH2).includes(kMain)) results.push(checkItem(8, 'H2 đầu tiên chứa từ khóa', 'green', 0.5, 0.5, 'H2 đầu tiên chứa từ khóa chính'))
  else results.push(checkItem(8, 'H2 đầu tiên chứa từ khóa', 'orange', 0.25, 0.5, 'Nên đưa từ khóa chính vào H2 đầu tiên'))

  // 9) Main keyword in first & last 100 words (0.5)
  const arrWords = text.replace(/\n/g, ' ').split(/\s+/).filter(Boolean)
  const firstPart = arrWords.slice(0, 100).join(' ').toLowerCase()
  const lastPart = arrWords.slice(Math.max(arrWords.length - 100, 0)).join(' ').toLowerCase()
  const appearStart = Boolean(kMain && firstPart.includes(kMain))
  const appearEnd = Boolean(kMain && lastPart.includes(kMain))
  if (appearStart && appearEnd) results.push(checkItem(9, 'Đầu & cuối bài', 'green', 0.5, 0.5, 'Từ khóa chính xuất hiện ở đầu và cuối bài'))
  else if (appearStart || appearEnd) results.push(checkItem(9, 'Đầu & cuối bài', 'orange', 0.25, 0.5, 'Nên xuất hiện ở cả đoạn đầu và đoạn cuối'))
  else results.push(checkItem(9, 'Đầu & cuối bài', 'red', 0, 0.5, 'Không xuất hiện ở cả đoạn đầu lẫn đoạn cuối'))

  // 10) Image & ALT contains main keyword (0.5)
  if (snapshot.imageAlts.length === 0) results.push(checkItem(10, 'Hình ảnh & ALT', 'red', 0, 0.5, 'Không có hình ảnh nào'))
  else if (kMain && snapshot.imageAlts.some((alt) => toLower(alt).includes(kMain))) results.push(checkItem(10, 'Hình ảnh & ALT', 'green', 0.5, 0.5, 'Có ảnh với ALT chứa từ khóa chính'))
  else results.push(checkItem(10, 'Hình ảnh & ALT', 'orange', 0.25, 0.5, 'Nên bổ sung từ khóa chính trong ALT ảnh'))

  // 11) External links (0.5) & 12) Internal links (0.5)
  const baseDomain = resolveDomain(url)
  const hasValidUrl = Boolean(baseDomain)
  const isExternal = (href: string): boolean => {
    if (!href || !/^https?:/i.test(href)) return false
    const domain = resolveDomain(href)
    return baseDomain ? Boolean(domain && domain !== baseDomain) : true
  }
  const isInternal = (href: string): boolean => {
    if (!href) return false
    if (/^https?:/i.test(href)) {
      const domain = resolveDomain(href)
      return baseDomain ? domain === baseDomain : false
    }
    return true
  }

  if (snapshot.linkHrefs.some(isExternal)) results.push(checkItem(11, 'Liên kết ngoài', 'green', 0.5, 0.5, 'Có ≥1 liên kết ngoài domain'))
  else results.push(checkItem(11, 'Liên kết ngoài', 'orange', 0.25, 0.5, 'Nên có liên kết ngoài domain'))

  if (hasValidUrl && snapshot.linkHrefs.some(isInternal)) results.push(checkItem(12, 'Liên kết nội bộ', 'green', 0.5, 0.5, 'Có ≥1 liên kết nội bộ'))
  else results.push(checkItem(12, 'Liên kết nội bộ', 'orange', 0.25, 0.5, hasValidUrl ? 'Nên có liên kết nội bộ' : 'Nên nhập link bài viết để kiểm tra SEO tốt hơn'))

  // 13) Keyword density (%) = (occ * kwWords / totalWords) * 100 (3.0)
  const clean = toLower(stripTags(contentHtml)).replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').trim()
  const kwNorm = kMain.replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').trim()
  const totalWords = wordCount(clean)
  const kwWords = wordCount(kwNorm)
  let occ = 0
  if (kwWords > 0) {
    const kwPattern = kwNorm.split(' ').map(escapeRegExp).join('\\s+')
    occ = (clean.match(new RegExp(`(^|\\s)${kwPattern}(?=\\s|$)`, 'gu')) ?? []).length
  }
  const density = totalWords > 0 ? ((occ * kwWords) / totalWords) * 100 : 0
  const densityFormatted = density.toFixed(2)
  if (density >= 2.0 && density <= 6.0) results.push(checkItem(13, 'Mật độ từ khóa', 'green', 3.0, 3.0, `Mật độ từ khóa đạt yêu cầu (${densityFormatted}%)`))
  else if (density > 6.0) results.push(checkItem(13, 'Mật độ từ khóa', 'orange', 1.5, 3.0, `Nên giảm mật độ từ khóa (${densityFormatted}%)`))
  else results.push(checkItem(13, 'Mật độ từ khóa', 'red', 0, 3.0, `Mật độ từ khóa thấp (${densityFormatted}%)`))

  const fourErrors =
    title.length === 0 &&
    results.some((r) => r.id === 7 && r.status === 'red') &&
    results.some((r) => r.id === 4 && r.status === 'red') &&
    results.some((r) => r.id === 5 && r.status === 'red')

  const rawScore = results.reduce((sum, r) => sum + r.points, 0)
  const score = isNoData ? 0 : fourErrors ? 1.0 : Number(Math.min(10, Math.max(0, rawScore)).toFixed(1))

  return {
    score,
    noData: isNoData,
    remark: getScoreRemark(score),
    checks: results,
    goodChecks: results.filter((c) => c.status === 'green'),
    warningChecks: results.filter((c) => c.status === 'orange'),
    badChecks: results.filter((c) => c.status === 'red'),
    stats: {
      wordCount: words,
      keywordCount: occ,
      keywordDensity: Number(densityFormatted),
      headingCount: snapshot.h1Texts.length + snapshot.h2Texts.length,
      imageCount: snapshot.imageAlts.length,
      linkCount: snapshot.linkHrefs.length,
    },
  }
}
