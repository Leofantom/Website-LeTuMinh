export interface ParsedModel {
  /** field name → "Type @attr …" (comments removed, whitespace collapsed) */
  fields: Record<string, string>
  blockAttributes: string[]
}

export const CMS_MODEL_NAMES = ['CmsPage', 'CmsBlock', 'CmsContent', 'CmsAuditLog'] as const

const MODEL_BLOCK = /^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm

const stripComment = (line: string) => line.replace(/\/\/.*$/, '').trim()
const normalize = (line: string) => line.replace(/\s+/g, ' ').trim()

export const parsePrismaModels = (source: string): Record<string, ParsedModel> => {
  const models: Record<string, ParsedModel> = {}
  for (const match of source.matchAll(MODEL_BLOCK)) {
    const [, name, body] = match
    if (!name || body === undefined) continue
    const model: ParsedModel = { fields: {}, blockAttributes: [] }
    for (const rawLine of body.split('\n')) {
      const line = normalize(stripComment(rawLine))
      if (!line) continue
      if (line.startsWith('@@')) {
        model.blockAttributes.push(line)
        continue
      }
      const [fieldName, ...rest] = line.split(' ')
      if (fieldName) model.fields[fieldName] = rest.join(' ')
    }
    models[name] = model
  }
  return models
}

export interface CompareOptions {
  /** Relation models ignored when comparing (relations to the host user table). Default: ['User']. */
  ignoredRelationModels?: string[]
  models?: readonly string[]
}

const baseType = (definition: string) => (definition.split(' ')[0] ?? '').replace(/[?[\]]/g, '')

/**
 * Compares the CMS models of the reference schema (`expected`) and the project schema (`actual`).
 * Returns the differences as strings; an empty array means compatible.
 */
export const compareCmsSchemas = (expected: string, actual: string, options: CompareOptions = {}): string[] => {
  const ignored = new Set(options.ignoredRelationModels ?? ['User'])
  const names = options.models ?? CMS_MODEL_NAMES
  const left = parsePrismaModels(expected)
  const right = parsePrismaModels(actual)
  const diffs: string[] = []

  const relevantFields = (model: ParsedModel) =>
    Object.fromEntries(Object.entries(model.fields).filter(([, def]) => !ignored.has(baseType(def))))

  for (const name of names) {
    const a = left[name]
    const b = right[name]
    if (!a || !b) {
      diffs.push(`${name}: thiếu model ở ${a ? 'schema dự án' : 'schema chuẩn'}`)
      continue
    }
    const fa = relevantFields(a)
    const fb = relevantFields(b)
    for (const field of new Set([...Object.keys(fa), ...Object.keys(fb)])) {
      if (fa[field] === fb[field]) continue
      if (fa[field] === undefined) diffs.push(`${name}.${field}: thừa ở schema dự án (${fb[field]})`)
      else if (fb[field] === undefined) diffs.push(`${name}.${field}: thiếu ở schema dự án`)
      else diffs.push(`${name}.${field}: chuẩn "${fa[field]}" ≠ dự án "${fb[field]}"`)
    }
    const ba = new Set(a.blockAttributes)
    const bb = new Set(b.blockAttributes)
    for (const attr of ba) if (!bb.has(attr)) diffs.push(`${name}: thiếu ${attr} ở schema dự án`)
    for (const attr of bb) if (!ba.has(attr)) diffs.push(`${name}: thừa ${attr} ở schema dự án`)
  }
  return diffs
}
