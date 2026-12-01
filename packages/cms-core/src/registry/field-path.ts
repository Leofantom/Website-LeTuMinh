type Json = unknown

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

const clone = <T>(value: T): T => structuredClone(value)

/** Calls `visit(parent, key)` for every location matching the path (`a.b`, `items.*.html`). Never creates keys. */
const visitPath = (node: Json, segments: string[], visit: (parent: Record<string, unknown> | unknown[], key: string | number) => void) => {
  const [head, ...rest] = segments
  if (head === undefined) return
  if (head === '*') {
    if (!Array.isArray(node)) return
    node.forEach((_, index) => {
      if (rest.length === 0) visit(node, index)
      else visitPath(node[index], rest, visit)
    })
    return
  }
  if (!isRecord(node) || !(head in node)) return
  if (rest.length === 0) visit(node, head)
  else visitPath(node[head], rest, visit)
}

/** Returns a copy of `root` with values at the paths replaced by `fn(value)`. */
export const mapAtPaths = <T>(root: T, paths: readonly string[], fn: (value: unknown) => unknown): T => {
  const copy = clone(root)
  for (const path of paths) {
    visitPath(copy, path.split('.'), (parent, key) => {
      ;(parent as Record<string | number, unknown>)[key] = fn((parent as Record<string | number, unknown>)[key])
    })
  }
  return copy
}

/** Sibling field name for media fields: `key` → `url`, `imageKey` → `imageUrl`, `logo` → `logoUrl`. */
export const siblingNameFor = (field: string): string => {
  if (field === 'key') return 'url'
  if (field.endsWith('Key')) return `${field.slice(0, -3)}Url`
  return `${field}Url`
}

/** Returns a copy with `siblingNameFor(key)` = `fn(value)` at every path (non-string values skipped). */
export const addSiblingsAtPaths = <T>(root: T, paths: readonly string[], fn: (value: string) => unknown): T => {
  const copy = clone(root)
  for (const path of paths) {
    visitPath(copy, path.split('.'), (parent, key) => {
      if (typeof key !== 'string' || !isRecord(parent)) return
      const value = parent[key]
      if (typeof value === 'string' && value) parent[siblingNameFor(key)] = fn(value)
    })
  }
  return copy
}

/** Applies `fn` to a string or to every string value of a localized object. */
export const mapStringOrLocalized = (value: unknown, fn: (s: string) => string): unknown => {
  if (typeof value === 'string') return fn(value)
  if (isRecord(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, typeof v === 'string' ? fn(v) : v]))
  }
  return value
}
