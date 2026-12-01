import { z } from 'zod'

/** Localized text: `{ vi: '…', en: '…' }`. Keys are the locale codes configured by the project. */
export type LocalizedText = Record<string, string>

export interface LocaleConfig {
  locales: readonly string[]
  defaultLocale: string
  /** Allowed icon keys. When empty, any kebab-case key up to 64 chars is accepted. */
  iconKeys?: readonly string[]
}

export interface LocalizedInputOptions {
  max?: number
  /** Defaults to `true`. With `false`, empty values resolve to `null`. */
  required?: boolean
}

/** Metadata attached to the JSON Schema so the admin can build generic forms. */
export type CmsFieldKind = 'localized' | 'localized-html' | 'icon'
export const CMS_KIND_META_KEY = 'x-cms-kind'

export interface LocaleHelpers {
  readonly locales: readonly string[]
  readonly defaultLocale: string
  readonly iconKeys: readonly string[] | undefined
  /** Required in every locale. */
  text(max?: number): z.ZodType<LocalizedText>
  /** Missing locales are filled from defaultLocale (or the first non-empty locale); all empty → error. */
  flexible(max?: number): z.ZodType<LocalizedText>
  /** May be empty; if at least one locale is set, the others get the fallback. */
  optional(max?: number): z.ZodType<LocalizedText | undefined>
  /** Localized HTML (required in every locale). Sanitized server-side when listed in htmlFields. */
  html(): z.ZodType<LocalizedText>
  /** Icon key validated against iconKeys. */
  icon(): z.ZodType<string>
  /** For titles/labels: accepts a string (applied to all locales) or an object; fills fallbacks. */
  localizedInput(options?: LocalizedInputOptions & { required?: true }): z.ZodType<LocalizedText>
  localizedInput(options: LocalizedInputOptions & { required: false }): z.ZodType<LocalizedText | null>
}

const ICON_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const boundedString = (max?: number) => (max === undefined ? z.string() : z.string().max(max))

/** Fills empty locales with the fallback value. Returns `null` when every locale is empty. */
export const fillLocales = (
  value: Partial<Record<string, string>>,
  locales: readonly string[],
  defaultLocale: string,
): LocalizedText | null => {
  const trimmed = Object.fromEntries(locales.map((l) => [l, (value[l] ?? '').trim()]))
  const fallback =
    trimmed[defaultLocale] || locales.map((l) => trimmed[l]).find((v): v is string => Boolean(v)) || ''
  if (!fallback) return null
  return Object.fromEntries(locales.map((l) => [l, trimmed[l] || fallback]))
}

export const createLocaleHelpers = (config: LocaleConfig): LocaleHelpers => {
  const { locales, defaultLocale, iconKeys } = config
  if (locales.length === 0) throw new Error('locales phải có ít nhất 1 phần tử')
  if (!locales.includes(defaultLocale)) {
    throw new Error(`defaultLocale "${defaultLocale}" không thuộc locales [${locales.join(', ')}]`)
  }

  const optionalShape = (max?: number) =>
    Object.fromEntries(locales.map((l) => [l, boundedString(max).optional()]))

  const exceedsMax = (value: LocalizedText, max?: number) =>
    max !== undefined && Object.values(value).some((v) => v.length > max)

  const text = (max?: number) =>
    z
      .object(Object.fromEntries(locales.map((l) => [l, boundedString(max).trim().min(1)])))
      .meta({ [CMS_KIND_META_KEY]: 'localized', ...(max ? { maxLength: max } : {}) }) as unknown as z.ZodType<LocalizedText>

  const flexible = (max?: number) =>
    z
      .object(optionalShape(max))
      .meta({ [CMS_KIND_META_KEY]: 'localized', ...(max ? { maxLength: max } : {}) })
      .transform((value, ctx) => {
        const filled = fillLocales(value, locales, defaultLocale)
        if (!filled) {
          ctx.addIssue({ code: 'custom', message: 'Vui lòng nhập nội dung cho ít nhất một ngôn ngữ' })
          return z.NEVER
        }
        return filled
      }) as unknown as z.ZodType<LocalizedText>

  const optional = (max?: number) =>
    z
      .object(optionalShape(max))
      .meta({ [CMS_KIND_META_KEY]: 'localized', ...(max ? { maxLength: max } : {}) })
      .nullish()
      .transform((value) => (value ? (fillLocales(value, locales, defaultLocale) ?? undefined) : undefined)) as unknown as z.ZodType<
      LocalizedText | undefined
    >

  const html = () =>
    z
      .object(Object.fromEntries(locales.map((l) => [l, z.string().trim().min(1)])))
      .meta({ [CMS_KIND_META_KEY]: 'localized-html' }) as unknown as z.ZodType<LocalizedText>

  const icon = () =>
    (iconKeys && iconKeys.length > 0
      ? z.enum(iconKeys as [string, ...string[]])
      : z.string().max(64).regex(ICON_KEY_PATTERN, 'Icon key chỉ gồm chữ thường, số và gạch ngang')
    ).meta({ [CMS_KIND_META_KEY]: 'icon' }) as z.ZodType<string>

  function localizedInput(options: LocalizedInputOptions = {}): z.ZodType<LocalizedText | null> {
    const { max, required = true } = options
    return z
      .union([z.string(), z.record(z.string(), z.string())])
      .nullish()
      .transform((raw, ctx) => {
        const source: Partial<Record<string, string>> =
          typeof raw === 'string' ? Object.fromEntries(locales.map((l) => [l, raw])) : (raw ?? {})
        const filled = fillLocales(source, locales, defaultLocale)
        if (!filled) {
          if (required) {
            ctx.addIssue({ code: 'custom', message: 'Không được để trống' })
            return z.NEVER
          }
          return null
        }
        if (exceedsMax(filled, max)) {
          ctx.addIssue({ code: 'custom', message: `Tối đa ${max} ký tự mỗi ngôn ngữ` })
          return z.NEVER
        }
        return filled
      })
  }

  return {
    locales,
    defaultLocale,
    iconKeys,
    text,
    flexible,
    optional,
    html,
    icon,
    localizedInput: localizedInput as LocaleHelpers['localizedInput'],
  }
}
