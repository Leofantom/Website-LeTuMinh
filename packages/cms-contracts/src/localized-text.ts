import type { LocalizedText } from './locale'

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Reads localized text stored in a TEXT column (Musica compatible):
 * - JSON string `{"vi":"…","en":"…"}` → object keyed by locale
 * - plain string → the same value for every locale
 */
export const parseLocalizedText = (
  raw: string | null | undefined,
  locales: readonly string[],
): LocalizedText => {
  const empty = Object.fromEntries(locales.map((l) => [l, '']))
  if (!raw) return empty
  try {
    const parsed: unknown = JSON.parse(raw)
    if (isPlainObject(parsed) && locales.some((l) => l in parsed)) {
      return Object.fromEntries(
        locales.map((l) => {
          const v = parsed[l]
          return [l, typeof v === 'string' ? v : '']
        }),
      )
    }
  } catch {
    // not JSON → treat as a plain string
  }
  return Object.fromEntries(locales.map((l) => [l, raw]))
}

/** Serializes localized text to a JSON string in `locales` order. */
export const serializeLocalizedText = (value: LocalizedText, locales: readonly string[]): string =>
  JSON.stringify(Object.fromEntries(locales.map((l) => [l, value[l] ?? ''])))

/** Picks text by locale; empty → fallbackLocale → first non-empty value. */
export const pickText = (
  value: Partial<LocalizedText> | null | undefined,
  locale: string,
  fallbackLocale?: string,
): string => {
  if (!value) return ''
  const direct = value[locale]?.trim()
  if (direct) return value[locale] as string
  if (fallbackLocale && value[fallbackLocale]?.trim()) return value[fallbackLocale] as string
  return Object.values(value).find((v): v is string => typeof v === 'string' && v.trim() !== '') ?? ''
}
