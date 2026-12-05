import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { autoExcerpt, normalizePoemHtml, plainText, poemStanzas, readingMinutes, slugify } from '../src/library/text'
import { parseScore, serializeScore } from '../src/shared/score/check'
import { applyLyrics, extractLyrics } from '../src/shared/score/lyrics'

const flat = (html: string) => html.replace(/\n/g, '')

describe('text helpers', () => {
  it('slugifies Vietnamese titles', () => {
    expect(slugify('Đàn sếu bay về phương Nam!')).toBe('dan-seu-bay-ve-phuong-nam')
    expect(slugify('  Thơ — dịch  ')).toBe('tho-dich')
    expect(slugify('!!!')).toBe('')
  })

  it('makes plain text, excerpts and reading time', () => {
    expect(plainText('<p>A&nbsp;<b>B</b></p><p>C &amp; D</p>')).toBe('A B C & D')
    const long = `<p>${'từ '.repeat(400)}</p>`
    expect(autoExcerpt(long).length).toBeLessThanOrEqual(261)
    expect(autoExcerpt(long).endsWith('…')).toBe(true)
    expect(autoExcerpt('<p>Ngắn.</p>')).toBe('Ngắn.')
    expect(readingMinutes(long)).toBe(2)
    expect(readingMinutes('')).toBe(1)
  })
})

describe('poem HTML', () => {
  it('keeps stanzas typed with line breaks', () => {
    expect(flat(normalizePoemHtml('<p>a<br>b</p><p>c<br>d</p>'))).toBe('<p>a<br>b</p><p>c<br>d</p>')
  })

  it('turns one-line paragraphs separated by blank ones into stanzas (Word paste)', () => {
    expect(flat(normalizePoemHtml('<p>a</p><p>b</p><p>&nbsp;</p><p>c</p><p>d</p>'))).toBe('<p>a<br>b</p><p>c<br>d</p>')
  })

  it('splits a stanza on an empty line and drops empty stanzas', () => {
    expect(flat(normalizePoemHtml('<p>a<br>b<br><br>c</p><p></p>'))).toBe('<p>a<br>b</p><p>c</p>')
  })

  it('keeps inline formatting', () => {
    expect(flat(normalizePoemHtml('<p><em>(1990)</em><br><strong>a</strong></p>'))).toBe('<p><em>(1990)</em><br><strong>a</strong></p>')
    expect(poemStanzas('<p>a<br>b</p><p>c</p>')).toEqual([['a', 'b'], ['c']])
  })
})

const w = new JSDOM('').window
const note = (step: string, extra = '') => `<note><pitch><step>${step}</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>quarter</type>${extra}</note>`
const score = () =>
  parseScore(
    `<score-partwise><part-list><score-part id="P1"><part-name>V</part-name></score-part></part-list><part id="P1">
<measure number="1"><attributes><divisions>2</divisions></attributes>${note('C')}${note('D')}${note('E', '<notations><slur type="start"/></notations>')}${note('F', '<notations><slur type="stop"/></notations>')}</measure>
<measure number="2">${note('G')}${note('A')}${note('B')}${note('C')}</measure></part></score-partwise>`,
    new w.DOMParser(),
  )
const lyricsOf = (doc: Document) =>
  Array.from(doc.getElementsByTagName('note')).map((n) =>
    Array.from(n.getElementsByTagName('lyric'))
      .map((l) => l.getElementsByTagName('text')[0]?.textContent)
      .join('/'),
  )

describe('lyrics alignment', () => {
  it('places one syllable per note and holds a word over a slur', () => {
    const doc = score()
    const [report] = applyLyrics(doc, { verses: ['một hai ba bốn năm sáu bảy'], slurMode: 'auto' })
    expect(lyricsOf(doc)).toEqual(['một', 'hai', 'ba', '', 'bốn', 'năm', 'sáu', 'bảy'])
    expect(report).toMatchObject({ words: 7, placed: 7, freeLeft: 0 })
  })

  it('follows _ + @N and reports overflow', () => {
    const doc = score()
    applyLyrics(doc, { verses: ['a_ + b @2 c d'], slurMode: 'noslur' })
    expect(lyricsOf(doc)).toEqual(['a', '', '', 'b', 'c', 'd', '', ''])
    const [over] = applyLyrics(score(), { verses: ['1 2 3 4 5 6 7 8 9 10'], slurMode: 'noslur' })
    expect(over!.overflowAt).toBeDefined()
  })

  it('writes several verses and the tempo, and reads them back', () => {
    const doc = score()
    const verses = ['một hai ba bốn năm sáu bảy', 'la la la la']
    applyLyrics(doc, { verses, slurMode: 'auto' }, 90)
    const xml = serializeScore(doc, new w.XMLSerializer())
    expect(xml).toContain('<per-minute>90</per-minute>')
    const again = parseScore(xml, new w.DOMParser())
    const back = extractLyrics(again, 'auto')
    const copy = score()
    applyLyrics(copy, { verses: back, slurMode: 'auto' })
    expect(lyricsOf(copy)).toEqual(lyricsOf(again))
  })

  it('keeps the lyrics already in the file when no verse has words', () => {
    const doc = score()
    applyLyrics(doc, { verses: ['a b c d e f g'], slurMode: 'auto' })
    applyLyrics(doc, { verses: ['', ' '], slurMode: 'auto' })
    expect(lyricsOf(doc)[0]).toBe('a')
  })
})
