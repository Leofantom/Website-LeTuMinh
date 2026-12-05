/** Reads a MusicXML file: plain .musicxml/.xml, or compressed .mxl (a zip archive). */

export type InflateRaw = (data: Uint8Array) => Promise<Uint8Array>

const u16 = (b: Uint8Array, o: number) => b[o]! | (b[o + 1]! << 8)
const u32 = (b: Uint8Array, o: number) => (u16(b, o) | (u16(b, o + 2) << 16)) >>> 0

interface ZipEntry {
  name: string
  method: number
  size: number
  offset: number
}

const entries = (b: Uint8Array): ZipEntry[] => {
  let end = -1
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65_557); i--) {
    if (u32(b, i) === 0x06054b50) {
      end = i
      break
    }
  }
  if (end < 0) throw new Error('Tệp .mxl bị hỏng (không đọc được nội dung nén).')
  const count = u16(b, end + 10)
  let p = u32(b, end + 16)
  const list: ZipEntry[] = []
  const decoder = new TextDecoder()
  for (let k = 0; k < count; k++) {
    if (u32(b, p) !== 0x02014b50) throw new Error('Tệp .mxl bị hỏng.')
    const nameLen = u16(b, p + 28)
    const extraLen = u16(b, p + 30)
    const commentLen = u16(b, p + 32)
    list.push({ name: decoder.decode(b.subarray(p + 46, p + 46 + nameLen)), method: u16(b, p + 10), size: u32(b, p + 20), offset: u32(b, p + 42) })
    p += 46 + nameLen + extraLen + commentLen
  }
  return list
}

const read = async (b: Uint8Array, e: ZipEntry, inflateRaw: InflateRaw) => {
  const start = e.offset + 30 + u16(b, e.offset + 26) + u16(b, e.offset + 28)
  const raw = b.subarray(start, start + e.size)
  if (e.method === 0) return raw
  if (e.method === 8) return inflateRaw(raw)
  throw new Error('Tệp .mxl dùng kiểu nén không hỗ trợ.')
}

const isZip = (b: Uint8Array) => b.length > 4 && u32(b, 0) === 0x04034b50

export const readScoreFile = async (bytes: Uint8Array, inflateRaw: InflateRaw): Promise<string> => {
  const decoder = new TextDecoder()
  if (!isZip(bytes)) return decoder.decode(bytes).replace(/^\uFEFF/, '')
  const list = entries(bytes)
  const container = list.find((e) => e.name === 'META-INF/container.xml')
  let target = list.find((e) => !e.name.startsWith('META-INF/') && /\.(xml|musicxml)$/i.test(e.name))?.name
  if (container) {
    const xml = decoder.decode(await read(bytes, container, inflateRaw))
    target = xml.match(/full-path="([^"]+)"/)?.[1] ?? target
  }
  const entry = list.find((e) => e.name === target)
  if (!entry) throw new Error('Tệp .mxl không chứa bản nhạc MusicXML.')
  return decoder.decode(await read(bytes, entry, inflateRaw)).replace(/^\uFEFF/, '')
}
