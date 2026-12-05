import type { SlurMode, SongLyrics } from '../../src/shared/score/lyrics'

/** Reads the proofread lyrics files: "#NOSLUR" / "#SLUR2" options on top, then "[1]", "[2]"... blocks. */
export const parseLyricsFile = (text: string): SongLyrics => {
  const options = new Set([...text.matchAll(/^#(\w+)/gm)].map((m) => m[1]))
  const slurMode: SlurMode = options.has('NOSLUR') ? 'noslur' : options.has('SLUR2') ? 'slur2' : 'auto'
  const blocks = new Map<number, string>()
  for (const m of text.matchAll(/\[(\d+)\]\s*([\s\S]*?)(?=\n\[\d+\]|$)/g)) blocks.set(Number(m[1]), m[2]!.trim())
  const max = Math.max(0, ...blocks.keys())
  return { slurMode, verses: Array.from({ length: max }, (_, i) => (blocks.get(i + 1) ?? '').replace(/\s+/g, ' ').trim()) }
}
