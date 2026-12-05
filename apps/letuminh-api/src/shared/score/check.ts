/** Parses a MusicXML document and lists what is visibly wrong with it. */

export interface ScoreInfo {
  measures: number
  /** e.g. "12/8" (first time signature). */
  time: string | null
  /** Verse numbers that already have lyrics. */
  lyricVerses: number[]
  tempo: number | null
  /** Measures whose notes do not add up to the time signature (pickup and last measure excluded). */
  badMeasures: { number: string; expected: number; actual: number }[]
}

export const parseScore = (xml: string, parser: { parseFromString(s: string, type: 'application/xml'): Document }): Document => {
  const doc = parser.parseFromString(xml, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Tệp không phải MusicXML hợp lệ (lỗi cú pháp XML).')
  const root = doc.documentElement?.tagName
  if (root === 'score-timewise') throw new Error('Bản nhạc dạng "timewise" chưa được hỗ trợ. Hãy xuất lại dạng MusicXML thông thường (partwise).')
  if (root !== 'score-partwise') throw new Error('Tệp không phải MusicXML (thiếu thẻ score-partwise).')
  if (!doc.getElementsByTagName('note').length) throw new Error('Bản nhạc không có nốt nào.')
  return doc
}

const kids = (el: Element, tag: string) => Array.from(el.children).filter((c) => c.tagName === tag)
const kid = (el: Element, tag: string) => Array.from(el.children).find((c) => c.tagName === tag)
const num = (el: Element | undefined) => (el ? Number(el.textContent) : NaN)

export const inspectScore = (doc: Document): ScoreInfo => {
  const part = doc.getElementsByTagName('part')[0]!
  const measures = kids(part, 'measure')
  let divisions = 1
  let beats = 4
  let beatType = 4
  let time: string | null = null
  const bad: ScoreInfo['badMeasures'] = []
  measures.forEach((m, i) => {
    for (const a of kids(m, 'attributes')) {
      const d = num(kid(a, 'divisions'))
      if (d > 0) divisions = d
      const t = kid(a, 'time')
      if (t) {
        beats = num(kid(t, 'beats')) || beats
        beatType = num(kid(t, 'beat-type')) || beatType
        time ??= `${beats}/${beatType}`
      }
    }
    if (i === 0 || i === measures.length - 1 || m.getAttribute('implicit') === 'yes') return
    let total = 0
    for (const n of kids(m, 'note')) {
      if (kid(n, 'chord') || kid(n, 'grace')) continue
      const v = kid(n, 'voice')?.textContent?.trim() || '1'
      if (v !== '1') continue
      total += num(kid(n, 'duration')) || 0
    }
    const expected = (beats * 4 * divisions) / beatType
    if (total > 0 && Math.abs(total - expected) > 0.01) bad.push({ number: m.getAttribute('number') ?? String(i + 1), expected: beats, actual: Math.round((total / expected) * beats * 100) / 100 })
  })
  const verses = new Set<number>()
  for (const l of Array.from(part.getElementsByTagName('lyric'))) if (l.textContent?.trim()) verses.add(Number(l.getAttribute('number') ?? 1) || 1)
  const sound = Array.from(doc.getElementsByTagName('sound')).find((s) => s.getAttribute('tempo'))
  const perMinute = doc.getElementsByTagName('per-minute')[0]
  const tempo = Number(sound?.getAttribute('tempo') ?? perMinute?.textContent ?? NaN)
  return {
    measures: measures.length,
    time,
    lyricVerses: [...verses].sort((a, b) => a - b),
    tempo: Number.isFinite(tempo) && tempo > 0 ? Math.round(tempo) : null,
    badMeasures: bad,
  }
}

export const serializeScore = (doc: Document, serializer: { serializeToString(n: Node): string }) => {
  const xml = serializer.serializeToString(doc)
  return xml.startsWith('<?xml') ? xml : `<?xml version="1.0" encoding="UTF-8"?>\n${xml}`
}
