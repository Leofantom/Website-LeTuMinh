import { randomUUID } from 'node:crypto'
import type {
  CmsAuditLogRow,
  CmsBlockRow,
  CmsContentRow,
  CmsDelegate,
  CmsPageRow,
  CmsPrismaClient,
  CmsPrismaTx,
  PrismaArgs,
} from '../prisma/types'

/**
 * In-memory Prisma fake for the 4 CMS tables — covers every query shape core uses:
 * where (=, in, not, contains+mode, OR/AND/NOT), orderBy, skip/take, nested include, _count,
 * unique (P2002), FK (P2003), not found (P2025), cascade delete, $transaction with rollback.
 * For unit tests of core and of host projects. NEVER use in production.
 */

type Row = Record<string, unknown>
type ModelName = 'cmsPage' | 'cmsBlock' | 'cmsContent' | 'cmsAuditLog'
type Op = 'findUnique' | 'findFirst' | 'findMany' | 'count' | 'create' | 'update' | 'delete'

interface Relation {
  model: ModelName
  /** many: children point their fk at this record id; one: this record holds the fk. */
  kind: 'many' | 'one'
  fk: string
}

interface ModelSpec {
  defaults: () => Row
  unique: string[][]
  parent?: { field: string; model: ModelName }
  relations: Record<string, Relation>
}

const SPECS: Record<ModelName, ModelSpec> = {
  cmsPage: {
    defaults: () => ({ metaDescription: null, ogImageKey: null, status: 'draft', ownerType: null, ownerId: null }),
    unique: [['id'], ['slug']],
    relations: { blocks: { model: 'cmsBlock', kind: 'many', fk: 'pageId' } },
  },
  cmsBlock: {
    defaults: () => ({ icon: null, groupKeys: [], displayOrder: 0, isVisible: true, isFeatured: false }),
    unique: [['id'], ['pageId', 'blockKey']],
    parent: { field: 'pageId', model: 'cmsPage' },
    relations: {
      contents: { model: 'cmsContent', kind: 'many', fk: 'blockId' },
      page: { model: 'cmsPage', kind: 'one', fk: 'pageId' },
    },
  },
  cmsContent: {
    defaults: () => ({ content: {}, displayOrder: 0 }),
    unique: [['id']],
    parent: { field: 'blockId', model: 'cmsBlock' },
    relations: { block: { model: 'cmsBlock', kind: 'one', fk: 'blockId' } },
  },
  cmsAuditLog: { defaults: () => ({ diff: null }), unique: [['id']], relations: {} },
}

const HAS_UPDATED_AT: Record<ModelName, boolean> = { cmsPage: true, cmsBlock: true, cmsContent: true, cmsAuditLog: false }

export class FakePrismaError extends Error {
  constructor(
    readonly code: 'P2002' | 'P2003' | 'P2025',
    message: string,
    readonly meta?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'PrismaClientKnownRequestError'
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && !(v instanceof Date)

const OPERATOR_KEYS = new Set(['in', 'not', 'contains', 'mode', 'equals', 'gt', 'gte', 'lt', 'lte', 'startsWith'])
const isOperatorObject = (v: unknown): v is Record<string, unknown> =>
  isRecord(v) && Object.keys(v).length > 0 && Object.keys(v).every((k) => OPERATOR_KEYS.has(k))

const comparable = (v: unknown) => (v instanceof Date ? v.getTime() : v)
const equals = (a: unknown, b: unknown) => JSON.stringify(comparable(a)) === JSON.stringify(comparable(b))

const matchesValue = (actual: unknown, condition: unknown): boolean => {
  if (!isOperatorObject(condition)) return equals(actual, condition)
  const insensitive = condition.mode === 'insensitive'
  const norm = (v: unknown) => (insensitive && typeof v === 'string' ? v.toLowerCase() : v)
  if ('equals' in condition && !equals(actual, condition.equals)) return false
  if ('in' in condition && !(condition.in as unknown[]).some((v) => equals(actual, v))) return false
  if ('not' in condition && matchesValue(actual, condition.not)) return false
  if ('contains' in condition && !String(norm(actual) ?? '').includes(String(norm(condition.contains)))) return false
  if ('startsWith' in condition && !String(norm(actual) ?? '').startsWith(String(norm(condition.startsWith)))) return false
  const a = comparable(actual) as number
  if ('gt' in condition && !(a > (comparable(condition.gt) as number))) return false
  if ('gte' in condition && !(a >= (comparable(condition.gte) as number))) return false
  if ('lt' in condition && !(a < (comparable(condition.lt) as number))) return false
  if ('lte' in condition && !(a <= (comparable(condition.lte) as number))) return false
  return true
}

const matchesWhere = (row: Row, where: unknown): boolean => {
  if (!isRecord(where)) return true
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'OR') return (condition as unknown[]).some((w) => matchesWhere(row, w))
    if (key === 'AND') return (condition as unknown[]).every((w) => matchesWhere(row, w))
    if (key === 'NOT') return !matchesWhere(row, condition)
    return matchesValue(row[key], condition)
  })
}

const sortRows = (rows: Row[], orderBy: unknown): Row[] => {
  if (!orderBy) return rows
  const rules = (Array.isArray(orderBy) ? orderBy : [orderBy]).flatMap((o) => Object.entries(o as Record<string, string>))
  return [...rows].sort((x, y) => {
    for (const [field, dir] of rules) {
      const a = comparable(x[field]) as number | string
      const b = comparable(y[field]) as number | string
      if (a === b) continue
      return (a < b ? -1 : 1) * (dir === 'desc' ? -1 : 1)
    }
    return 0
  })
}

export interface FakeCmsPrisma extends CmsPrismaClient {
  /** Raw table data (for test assertions only). */
  readonly __tables: Record<ModelName, Row[]>
  /** The next `model.op` call throws — for testing transaction rollback. */
  __failNext(model: ModelName, op: Op): void
}

export const createFakeCmsPrisma = (): FakeCmsPrisma => {
  let tables: Record<ModelName, Row[]> = { cmsPage: [], cmsBlock: [], cmsContent: [], cmsAuditLog: [] }
  const failures: { model: ModelName; op: Op }[] = []
  let clock = Date.now()
  const now = () => new Date((clock += 1))

  const maybeFail = (model: ModelName, op: Op) => {
    const index = failures.findIndex((f) => f.model === model && f.op === op)
    if (index >= 0) {
      failures.splice(index, 1)
      throw new Error(`Injected failure: ${model}.${op}`)
    }
  }

  const project = (model: ModelName, row: Row, include: unknown): Row => {
    const out: Row = structuredClone(row)
    if (!isRecord(include)) return out
    for (const [name, spec] of Object.entries(include)) {
      if (name === '_count') {
        const select = (spec as { select?: Record<string, boolean> }).select ?? {}
        out._count = Object.fromEntries(
          Object.keys(select).map((rel) => {
            const r = SPECS[model].relations[rel] as Relation
            return [rel, tables[r.model].filter((child) => child[r.fk] === row.id).length]
          }),
        )
        continue
      }
      const relation = SPECS[model].relations[name]
      if (!relation || !spec) continue
      const opts = isRecord(spec) ? spec : {}
      if (relation.kind === 'many') {
        const children = tables[relation.model].filter((c) => c[relation.fk] === row.id && matchesWhere(c, opts.where))
        out[name] = sortRows(children, opts.orderBy).map((c) => project(relation.model, c, opts.include))
      } else {
        const parent = tables[relation.model].find((p) => p.id === row[relation.fk])
        out[name] = parent ? project(relation.model, parent, opts.include) : null
      }
    }
    return out
  }

  const assertUnique = (model: ModelName, candidate: Row, exceptId?: unknown) => {
    for (const fields of SPECS[model].unique) {
      const clash = tables[model].some(
        (r) => r.id !== exceptId && fields.every((f) => equals(r[f], candidate[f])),
      )
      if (clash) throw new FakePrismaError('P2002', `Unique constraint failed on ${fields.join(',')}`, { target: fields })
    }
  }

  const assertParent = (model: ModelName, row: Row) => {
    const parent = SPECS[model].parent
    if (parent && !tables[parent.model].some((p) => p.id === row[parent.field])) {
      throw new FakePrismaError('P2003', `Foreign key constraint failed on ${parent.field}`)
    }
  }

  const cascadeDelete = (model: ModelName, id: unknown) => {
    for (const relation of Object.values(SPECS[model].relations)) {
      if (relation.kind !== 'many') continue
      const children = tables[relation.model].filter((c) => c[relation.fk] === id)
      for (const child of children) cascadeDelete(relation.model, child.id)
      tables[relation.model] = tables[relation.model].filter((c) => c[relation.fk] !== id)
    }
  }

  const delegate = <R>(model: ModelName): CmsDelegate<R> => {
    const find = (args: PrismaArgs = {}) => {
      const rows = sortRows(tables[model].filter((r) => matchesWhere(r, args.where)), args.orderBy)
      const skip = (args.skip as number | undefined) ?? 0
      const take = args.take as number | undefined
      return rows.slice(skip, take === undefined ? undefined : skip + take)
    }
    return {
      findUnique: async (args: PrismaArgs) => {
        maybeFail(model, 'findUnique')
        const row = find(args)[0]
        return (row ? project(model, row, args.include) : null) as never
      },
      findFirst: async (args: PrismaArgs = {}) => {
        maybeFail(model, 'findFirst')
        const row = find(args)[0]
        return (row ? project(model, row, args.include) : null) as never
      },
      findMany: async (args: PrismaArgs = {}) => {
        maybeFail(model, 'findMany')
        return find(args).map((r) => project(model, r, args.include)) as never
      },
      count: async (args: PrismaArgs = {}) => {
        maybeFail(model, 'count')
        return tables[model].filter((r) => matchesWhere(r, args.where)).length
      },
      create: async (args: PrismaArgs) => {
        maybeFail(model, 'create')
        const timestamp = now()
        const row: Row = {
          id: randomUUID(),
          ...SPECS[model].defaults(),
          ...structuredClone(args.data as Row),
          createdAt: timestamp,
          ...(HAS_UPDATED_AT[model] ? { updatedAt: timestamp } : {}),
        }
        assertParent(model, row)
        assertUnique(model, row)
        tables[model].push(row)
        return structuredClone(row) as R
      },
      update: async (args: PrismaArgs) => {
        maybeFail(model, 'update')
        const index = tables[model].findIndex((r) => matchesWhere(r, args.where))
        if (index < 0) throw new FakePrismaError('P2025', 'Record to update not found.')
        const current = tables[model][index] as Row
        const next: Row = {
          ...current,
          ...structuredClone(args.data as Row),
          ...(HAS_UPDATED_AT[model] ? { updatedAt: now() } : {}),
        }
        assertUnique(model, next, current.id)
        tables[model][index] = next
        return structuredClone(next) as R
      },
      delete: async (args: PrismaArgs) => {
        maybeFail(model, 'delete')
        const row = tables[model].find((r) => matchesWhere(r, args.where))
        if (!row) throw new FakePrismaError('P2025', 'Record to delete does not exist.')
        cascadeDelete(model, row.id)
        tables[model] = tables[model].filter((r) => r !== row)
        return structuredClone(row) as R
      },
    }
  }

  const client = {
    cmsPage: delegate<CmsPageRow>('cmsPage'),
    cmsBlock: delegate<CmsBlockRow>('cmsBlock'),
    cmsContent: delegate<CmsContentRow>('cmsContent'),
    cmsAuditLog: delegate<CmsAuditLogRow>('cmsAuditLog'),
    async $transaction<T>(fn: (tx: CmsPrismaTx) => Promise<T>): Promise<T> {
      const snapshot = structuredClone(tables)
      try {
        return await fn(client)
      } catch (error) {
        tables = snapshot
        throw error
      }
    },
    get __tables() {
      return tables
    },
    __failNext(model: ModelName, op: Op) {
      failures.push({ model, op })
    },
  }
  return client as FakeCmsPrisma
}
