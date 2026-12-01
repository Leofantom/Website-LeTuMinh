export interface CmsDiff {
  before: Record<string, unknown>
  after: Record<string, unknown>
}

const normalize = (value: unknown): unknown => {
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map(normalize)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((k) => [k, normalize((value as Record<string, unknown>)[k])]),
    )
  }
  return value ?? null
}

const isEqual = (a: unknown, b: unknown) => JSON.stringify(normalize(a)) === JSON.stringify(normalize(b))

/** Keeps only changed fields. No change → `null`. */
export const computeDiff = (before: Record<string, unknown>, after: Record<string, unknown>): CmsDiff | null => {
  const diff: CmsDiff = { before: {}, after: {} }
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (isEqual(before[key], after[key])) continue
    diff.before[key] = normalize(before[key])
    diff.after[key] = normalize(after[key])
  }
  return Object.keys(diff.after).length === 0 ? null : diff
}
