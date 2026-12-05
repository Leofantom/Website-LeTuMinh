import { JSDOM } from 'jsdom'
import { inspectScore, parseScore, type ScoreInfo, serializeScore } from '../shared/score/check'
import { applyLyrics, type SongLyrics, type VerseReport } from '../shared/score/lyrics'

let window: JSDOM['window'] | undefined
const dom = () => (window ??= new JSDOM('').window)

export const parseMusicXml = (xml: string) => parseScore(xml, new (dom().DOMParser)())

/** The score shown on the site: the uploaded MusicXML with the edited lyrics and tempo applied. */
export const buildScore = (base: string, lyrics: SongLyrics, tempo: number | null): { xml: string; info: ScoreInfo; verses: VerseReport[] } => {
  const doc = parseMusicXml(base)
  const verses = applyLyrics(doc, lyrics, tempo)
  return { xml: serializeScore(doc, new (dom().XMLSerializer)()), info: inspectScore(doc), verses }
}
