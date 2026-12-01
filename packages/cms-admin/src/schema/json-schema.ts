/** Helpers reading the JSON Schema produced by `z.toJSONSchema` (registry) to build generic forms. */
export type JsonSchema = Record<string, unknown> & {
  type?: string | string[]
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  enum?: unknown[]
  anyOf?: JsonSchema[]
  oneOf?: JsonSchema[]
  minimum?: number
  maximum?: number
  minItems?: number
  maxItems?: number
  maxLength?: number
}

export type FieldKind = 'localized' | 'localized-html' | 'icon' | 'media' | 'enum' | 'string' | 'number' | 'boolean' | 'array' | 'object' | 'unknown'

/** optional/nullable produce `anyOf: [schema, {type:'null'}]` → take the non-null branch. */
export const unwrap = (schema: JsonSchema | undefined): JsonSchema => {
  if (!schema) return {}
  const variants = schema.anyOf ?? schema.oneOf
  if (variants) {
    const real = variants.find((v) => v.type !== 'null')
    if (real) return { ...unwrap(real), ...Object.fromEntries(Object.entries(schema).filter(([k]) => k !== 'anyOf' && k !== 'oneOf')) }
  }
  return schema
}

export const kindOf = (raw: JsonSchema, isMedia: boolean): FieldKind => {
  const schema = unwrap(raw)
  const kind = schema['x-cms-kind']
  if (kind === 'localized' || kind === 'localized-html' || kind === 'icon') return kind
  if (isMedia) return 'media'
  if (schema.enum) return 'enum'
  const type = Array.isArray(schema.type) ? schema.type.find((t) => t !== 'null') : schema.type
  if (type === 'string') return 'string'
  if (type === 'number' || type === 'integer') return 'number'
  if (type === 'boolean') return 'boolean'
  if (type === 'array') return 'array'
  if (type === 'object') return 'object'
  return 'unknown'
}

/** Initial value for a new field. */
export const defaultFor = (raw: JsonSchema, locales: readonly string[]): unknown => {
  const schema = unwrap(raw)
  switch (kindOf(schema, false)) {
    case 'localized':
    case 'localized-html':
      return Object.fromEntries(locales.map((l) => [l, '']))
    case 'string':
      return ''
    case 'boolean':
      return false
    case 'array':
      return []
    case 'object':
      return Object.fromEntries(
        Object.entries(schema.properties ?? {})
          .filter(([key]) => (schema.required ?? []).includes(key))
          .map(([key, child]) => [key, defaultFor(child, locales)]),
      )
    default:
      return undefined
  }
}

/** `items.0.html` → `items.*.html` to match htmlFields/mediaFields/fieldLabels. */
export const childPath = (parent: string, key: string | number) =>
  typeof key === 'number' ? `${parent}.*` : parent ? `${parent}.${key}` : key

export interface SchemaFieldContext {
  locales: readonly string[]
  iconKeys: readonly string[] | null
  mediaFields: readonly string[]
  fieldLabels: Record<string, Record<string, string>>
  uiLocale: string
  mediaPreset: string
  t: (key: string) => string
}
