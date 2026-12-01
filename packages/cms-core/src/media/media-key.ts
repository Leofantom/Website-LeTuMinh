import { randomUUID } from 'node:crypto'

const MIME_EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
}
const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'])

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Server-generated key: `${prefix}/${preset}/${uuid}.${ext}` — clients never choose names. */
export const buildObjectKey = (prefix: string, preset: string, extension: string) =>
  `${prefix}/${preset}/${randomUUID()}.${extension}`

export const objectKeyPattern = (prefix: string) =>
  new RegExp(`^${escapeRegex(prefix)}/[a-z0-9-]+/[A-Za-z0-9-]+\\.[A-Za-z0-9]+$`)

export const isValidObjectKey = (key: string, prefix: string) => objectKeyPattern(prefix).test(key)

/** Keeps a valid image extension, otherwise derives it from the MIME type. */
export const extensionFor = (fileName: string, mime: string): string => {
  const fromName = fileName.includes('.') ? fileName.split('.').pop()?.toLowerCase() : undefined
  if (fromName && IMAGE_EXTENSIONS.has(fromName)) return fromName
  return MIME_EXTENSION[mime] ?? 'bin'
}

export const replaceExtension = (key: string, extension: string) => key.replace(/\.[A-Za-z0-9]+$/, `.${extension}`)
