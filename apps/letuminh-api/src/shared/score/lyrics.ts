/**
 * Places song lyrics on the melody of a MusicXML score. Runs on the server (jsdom) and in the admin (browser DOM).
 *
 * Each verse is a list of words separated by spaces. Vietnamese is sung one syllable per word, so each word
 * goes on the next note that can carry a syllable. Notes after the first one of a slur, and the second note of
 * a tie, are skipped because the previous syllable is still being sung on them.
 *
 *   word_   the syllable is held over one more note (word__ over two, ...)
 *   +       skip one note (an instrumental note)
 *   @17     continue at the first note of measure 17
 *   ^word   put the word on a note that would be skipped (slurred or tied)
 *   word*   the syllable is held until the next @N
 *   a~b     two words sung on one note
 */

export type SlurMode = 'auto' | 'noslur' | 'slur2'

export interface SongLyrics {
  verses: string[]
  /** How slurs in the score affect the placement. */
  slurMode: SlurMode
}

export interface VerseReport {
  verse: number
  words: number
  placed: number
  /** Notes able to carry a syllable that are left after the last word. */
  freeLeft: number
  /** Set when the verse has more words than notes: the extra words were appended to the last syllable. */
  overflowAt?: { index: number; word: string }
  /** '@N' pointing to a measure that does not exist. */
  badJumps: string[]
}

const children = (el: Element, tag: string) => Array.from(el.children).filter((c) => c.tagName === tag)
const child = (el: Element, tag: string) => Array.from(el.children).find((c) => c.tagName === tag)
const has = (el: Element, tag: string) => child(el, tag) !== undefined
const text = (el: Element | undefined) => el?.textContent ?? ''

export const firstPart = (doc: Document) => {
  const part = doc.getElementsByTagName('part')[0]
  if (!part) throw new Error('Bản nhạc không có bè (part) nào.')
  return part
}

const voiceOf = (n: Element) => text(child(n, 'voice')).trim() || '1'

const tieTypes = (n: Element) => children(n, 'tie').map((t) => t.getAttribute('type'))
const slurTypes = (n: Element) => children(n, 'notations').flatMap((nt) => children(nt, 'slur').map((s) => s.getAttribute('type')))

/** Sounding melody notes (first part, first voice) in order, with the notes that must not get a new syllable. */
export const melody = (doc: Document, slurMode: SlurMode = 'auto') => {
  const part = firstPart(doc)
  const notes: Element[] = []
  const tied = new Set<number>()
  let held = new Set<number>()
  let openSlurs = 0
  let slurLen = 0
  const measureOf = new Map<Element, string>()
  for (const m of children(part, 'measure')) for (const n of children(m, 'note')) measureOf.set(n, m.getAttribute('number') ?? '')

  for (const n of Array.from(part.getElementsByTagName('note'))) {
    if (voiceOf(n) !== '1') continue
    if (has(n, 'rest')) {
      openSlurs = 0 // a melisma never runs through a rest
      continue
    }
    if (has(n, 'chord') || has(n, 'grace')) continue
    const slurs = slurTypes(n)
    if (openSlurs && slurLen >= 6) openSlurs = 0 // an unclosed slur: give up after six notes
    const inside = openSlurs > 0
    if (slurs.includes('start') && inside && !slurs.includes('stop')) openSlurs = 0
    openSlurs = Math.max(0, openSlurs + slurs.filter((s) => s === 'start').length - slurs.filter((s) => s === 'stop').length)
    slurLen = inside ? slurLen + 1 : 0
    if (tieTypes(n).includes('stop')) {
      tied.add(notes.length)
      notes.push(n)
      continue
    }
    if (inside) held.add(notes.length)
    notes.push(n)
  }

  if (slurMode === 'slur2') {
    held = new Set()
    notes.slice(0, -1).forEach((n, i) => {
      if (!tied.has(i) && slurTypes(n).includes('start') && !tied.has(i + 1)) held.add(i + 1)
    })
  }
  if (slurMode === 'noslur') held = new Set()
  return { part, notes, tied, held, measureOf }
}

/** Splits a verse into its words; blank verses are kept so verse numbers stay stable. */
export const wordsOf = (verse: string) => verse.split(/\s+/).filter(Boolean)

const place = (m: ReturnType<typeof melody>, words: string[]) => {
  const { notes, tied, held, measureOf } = m
  const out = new Map<number, string>()
  const badJumps: string[] = []
  let overflowAt: VerseReport['overflowAt']
  let j = 0
  for (let k = 0; k < words.length; k++) {
    let w = words[k]!
    if (w === '+') {
      while (j < notes.length && tied.has(j)) j++
      j++
      continue
    }
    if (/^@\d+$/.test(w)) {
      const target = notes.findIndex((n) => measureOf.get(n) === w.slice(1))
      if (target < 0) badJumps.push(w)
      else j = target
      continue
    }
    const force = w.startsWith('^')
    while (j < notes.length && (held.has(j) || tied.has(j)) && !force) j++
    if (j >= notes.length) {
      overflowAt = { index: k, word: w }
      const rest = words.slice(k).filter((x) => x !== '+' && !/^@\d+$/.test(x)).map((x) => x.replace(/^\^/, '').replace(/_+$/, ''))
      if (out.size) {
        const last = Math.max(...out.keys())
        out.set(last, [out.get(last)!.replace(/_$/, ''), ...rest].join(' '))
      }
      break
    }
    const star = w.endsWith('*')
    w = w.replace(/\*+$/, '')
    const hold = w.length - w.replace(/_+$/, '').length || (star ? 1 : 0)
    out.set(j, w.replace(/^\^/, '').replace(/_+$/, '').replace(/~/g, ' ') + (hold ? '_' : ''))
    j += 1 + hold
  }
  let freeLeft = 0
  for (let i = j; i < notes.length; i++) if (!held.has(i) && !tied.has(i)) freeLeft++
  return { out, freeLeft, overflowAt, badJumps }
}

const AFTER_LYRIC = new Set(['play', 'listen'])

/** Re-appends the note's lyrics in verse order where MusicXML expects them (after notations, before play). */
const orderLyrics = (n: Element) => {
  const lyrics = children(n, 'lyric').sort((a, b) => Number(a.getAttribute('number') ?? 0) - Number(b.getAttribute('number') ?? 0))
  const anchor = Array.from(n.children).find((c) => AFTER_LYRIC.has(c.tagName)) ?? null
  for (const l of lyrics) n.insertBefore(l, anchor)
}

const setTempo = (doc: Document, part: Element, tempo: number) => {
  const m1 = child(part, 'measure')
  if (!m1) return
  for (const d of children(m1, 'direction')) if (d.getElementsByTagName('metronome').length) m1.removeChild(d)
  const el = (tag: string, value?: string, attrs: Record<string, string> = {}) => {
    const e = doc.createElement(tag)
    if (value !== undefined) e.textContent = value
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
    return e
  }
  const d = el('direction', undefined, { placement: 'above' })
  const dt = el('direction-type')
  const mt = el('metronome')
  mt.append(el('beat-unit', 'quarter'), el('per-minute', String(tempo)))
  dt.append(mt)
  d.append(dt, el('sound', undefined, { tempo: String(tempo) }))
  const attrs = child(m1, 'attributes')
  m1.insertBefore(d, attrs ? attrs.nextSibling : m1.firstChild)
}

/**
 * Writes the lyrics into the score (in place). When no verse has any word, the lyrics already in the score
 * are kept. Returns one report per verse.
 */
export const applyLyrics = (doc: Document, lyrics: SongLyrics, tempo?: number | null): VerseReport[] => {
  const m = melody(doc, lyrics.slurMode)
  const reports: VerseReport[] = []
  const verses = lyrics.verses.map(wordsOf)
  const active = verses.some((w) => w.length > 0)
  if (active) {
    const singable = new Set(m.notes)
    for (const n of Array.from(m.part.getElementsByTagName('note'))) {
      for (const l of children(n, 'lyric')) if (!singable.has(n)) n.removeChild(l)
    }
    for (const n of m.notes) for (const l of children(n, 'lyric')) n.removeChild(l)
    verses.forEach((words, i) => {
      const verse = i + 1
      const r = place(m, words)
      for (const [j, s] of r.out) {
        const l = doc.createElement('lyric')
        l.setAttribute('number', String(verse))
        const syl = doc.createElement('syllabic')
        syl.textContent = 'single'
        const t = doc.createElement('text')
        t.textContent = s.replace(/_$/, '')
        l.append(syl, t)
        if (s.endsWith('_')) l.append(doc.createElement('extend'))
        m.notes[j]!.append(l)
      }
      reports.push({ verse, words: words.filter((w) => w !== '+' && !/^@\d+$/.test(w)).length, placed: r.out.size, freeLeft: r.freeLeft, overflowAt: r.overflowAt, badJumps: r.badJumps })
    })
    for (const n of m.notes) orderLyrics(n)
  }
  if (tempo) setTempo(doc, m.part, tempo)
  return reports
}

const verseNo = (l: Element) => Number(l.getAttribute('number') ?? 1) || 1

/**
 * Reads the lyrics already in a score back into verses, written so that applyLyrics puts every syllable
 * back on the same note: '_' for held syllables, '+' or '@N' to skip notes without a syllable.
 */
export const extractLyrics = (doc: Document, slurMode: SlurMode = 'auto'): string[] => {
  const m = melody(doc, slurMode)
  const { notes, tied, held, measureOf } = m
  const blocked = (i: number) => held.has(i) || tied.has(i)
  const firstOfMeasure = new Map<string, number>()
  notes.forEach((n, i) => {
    const k = measureOf.get(n) ?? ''
    if (!firstOfMeasure.has(k)) firstOfMeasure.set(k, i)
  })
  const numbers = new Set<number>()
  for (const n of notes) for (const l of children(n, 'lyric')) if (l.textContent?.trim()) numbers.add(verseNo(l))
  const verses: string[] = []
  for (let v = 1; v <= Math.max(0, ...numbers); v++) {
    const words: string[] = []
    let j = 0 // where the next word would start looking, as in place()
    let prevExtend = false
    let prevIndex = -1
    notes.forEach((n, q) => {
      const l = children(n, 'lyric').find((x) => verseNo(x) === v)
      const syllable = l ? children(l, 'text').map((t) => t.textContent ?? '').join('').trim() : ''
      if (!l || !syllable) return
      const force = blocked(q)
      const landing = (from: number) => {
        let k = from
        while (!force && k < notes.length && blocked(k)) k++
        return k
      }
      if (prevIndex >= 0 && prevExtend && q - prevIndex - 1 > 0) {
        words[words.length - 1] += '_'.repeat(q - prevIndex - 1)
        j = q
      } else if (landing(j) !== q) {
        const plus = (from: number) => {
          let k = from
          let count = 0
          while (landing(k) !== q && k < q) {
            while (k < notes.length && tied.has(k)) k++
            k++
            count++
          }
          return landing(k) === q ? count : -1
        }
        const direct = plus(j)
        const start = firstOfMeasure.get(measureOf.get(n) ?? '') ?? q
        const viaJump = plus(start)
        if (direct >= 0 && (direct <= 4 || viaJump < 0)) words.push(...Array<string>(direct).fill('+'))
        else if (viaJump >= 0) words.push(`@${measureOf.get(n)}`, ...Array<string>(viaJump).fill('+'))
      }
      words.push((force ? '^' : '') + syllable.replace(/\s+/g, '~'))
      prevExtend = has(l, 'extend')
      prevIndex = q
      j = q + 1
    })
    // A held last syllable (nothing sung after it) still needs its extender line.
    if (prevExtend && words.length && !words[words.length - 1]!.endsWith('_')) words[words.length - 1] += '_'
    verses.push(words.join(' '))
  }
  return verses
}

/**
 * Fixes what optical music recognition gets wrong in printed lead sheets: drops dynamics, ornaments,
 * text directions, second voices and extra parts, and ties between notes of different pitch.
 */
export const cleanRecognizedScore = (doc: Document) => {
  const drop = (el: Element) => el.parentNode?.removeChild(el)
  for (const d of Array.from(doc.getElementsByTagName('direction'))) {
    if (['dynamics', 'octave-shift', 'wedge', 'words'].some((t) => d.getElementsByTagName(t).length)) drop(d)
  }
  for (const tag of ['dynamics', 'ornaments', 'articulations', 'technical']) for (const e of Array.from(doc.getElementsByTagName(tag))) drop(e)
  for (const nt of Array.from(doc.getElementsByTagName('notations'))) if (!nt.children.length) drop(nt)
  for (const n of Array.from(doc.getElementsByTagName('note'))) if (voiceOf(n) !== '1') drop(n)
  for (const tag of ['backup', 'forward']) for (const e of Array.from(doc.getElementsByTagName(tag))) drop(e)
  const parts = Array.from(doc.getElementsByTagName('part'))
  for (const p of parts.slice(1)) drop(p)
  for (const sp of Array.from(doc.getElementsByTagName('score-part')).slice(1)) drop(sp)

  const pitch = (n: Element) => {
    const p = child(n, 'pitch')
    return p ? `${text(child(p, 'step'))}/${text(child(p, 'alter')) || '0'}/${text(child(p, 'octave'))}` : null
  }
  const part = parts[0]
  if (!part) return
  const seq = Array.from(part.getElementsByTagName('note')).filter((n) => !has(n, 'rest') && !has(n, 'chord') && !has(n, 'grace'))
  seq.slice(0, -1).forEach((a, i) => {
    const b = seq[i + 1]!
    if (!tieTypes(a).includes('start') || pitch(a) === pitch(b)) return
    for (const [n, kind] of [[a, 'start'], [b, 'stop']] as const) {
      for (const t of children(n, 'tie')) if (t.getAttribute('type') === kind) n.removeChild(t)
      for (const nt of children(n, 'notations')) for (const t of children(nt, 'tied')) if (t.getAttribute('type') === kind) nt.removeChild(t)
    }
  })
}
