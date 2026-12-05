import { inspectScore, parseScore, serializeScore, type ScoreInfo } from '../../../letuminh-api/src/shared/score/check'
import { applyLyrics, extractLyrics, type SongLyrics, type VerseReport } from '../../../letuminh-api/src/shared/score/lyrics'
import { readScoreFile } from '../../../letuminh-api/src/shared/score/mxl'

export type { ScoreInfo, VerseReport }

const inflateRaw = async (data: Uint8Array) => {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

export const MAX_SCORE_BYTES = 10 * 1024 * 1024

/** Reads an uploaded .musicxml / .xml / .mxl file into MusicXML text, or throws a message for the editor. */
export const readUpload = async (file: File): Promise<{ xml: string; info: ScoreInfo }> => {
  if (file.size > MAX_SCORE_BYTES) throw new Error('Tệp quá lớn (tối đa 10 MB).')
  if (!/\.(musicxml|xml|mxl)$/i.test(file.name)) throw new Error('Chỉ nhận tệp MusicXML: .musicxml, .xml hoặc .mxl (xuất từ MuseScore, Sibelius, Finale…).')
  const xml = await readScoreFile(new Uint8Array(await file.arrayBuffer()), inflateRaw)
  const doc = parseScore(xml, new DOMParser())
  return { xml: serializeScore(doc, new XMLSerializer()), info: inspectScore(doc) }
}

export const scoreInfo = (xml: string) => inspectScore(parseScore(xml, new DOMParser()))

/** The score as the site will show it, plus how each verse fits the melody. */
export const buildScore = (base: string, lyrics: SongLyrics, tempo: number | null): { xml: string; reports: VerseReport[] } => {
  const doc = parseScore(base, new DOMParser())
  const reports = applyLyrics(doc, lyrics, tempo)
  return { xml: serializeScore(doc, new XMLSerializer()), reports }
}

export const lyricsInFile = (base: string, slurMode: SongLyrics['slurMode']) => extractLyrics(parseScore(base, new DOMParser()), slurMode).filter((v) => v.trim())

let osmd: Promise<void> | null = null
/** OpenSheetMusicDisplay, the same build the site uses. */
export const loadOsmd = () =>
  (osmd ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = '/assets/vendor/osmd/opensheetmusicdisplay.min.js'
    s.onload = () => resolve()
    s.onerror = () => {
      osmd = null
      reject(new Error('Không tải được bộ hiển thị bản nhạc.'))
    }
    document.head.appendChild(s)
  }))
