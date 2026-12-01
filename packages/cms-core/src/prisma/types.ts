/**
 * Minimal Prisma client shape required by core. Core does NOT import `@prisma/client`
 * because the client is generated in the host project. The host passes a PrismaClient (or PrismaService)
 * exposing the `cmsPage`, `cmsBlock`, `cmsContent` and `cmsAuditLog` delegates.
 */

export interface CmsPageRow {
  id: string
  slug: string
  title: string
  metaDescription: string | null
  ogImageKey: string | null
  status: string
  ownerType: string | null
  ownerId: string | null
  createdBy: string
  updatedBy: string
  createdAt: Date
  updatedAt: Date
}

export interface CmsBlockRow {
  id: string
  pageId: string
  blockKey: string
  blockType: string
  label: string
  icon: string | null
  groupKeys: string[]
  displayOrder: number
  isVisible: boolean
  isFeatured: boolean
  createdAt: Date
  updatedAt: Date
}

export interface CmsContentRow {
  id: string
  blockId: string
  contentType: string
  content: unknown
  displayOrder: number
  createdAt: Date
  updatedAt: Date
}

export interface CmsAuditLogRow {
  id: string
  actorId: string
  entityType: string
  entityId: string
  action: string
  diff: unknown
  createdAt: Date
}

export type CmsBlockWithContents = CmsBlockRow & { contents: CmsContentRow[] }
export type CmsPageWithTree = CmsPageRow & { blocks: CmsBlockWithContents[] }

export type PrismaArgs = Record<string, unknown>

export interface CmsDelegate<Row> {
  findUnique<R = Row>(args: PrismaArgs): Promise<R | null>
  findFirst<R = Row>(args?: PrismaArgs): Promise<R | null>
  findMany<R = Row>(args?: PrismaArgs): Promise<R[]>
  count(args?: PrismaArgs): Promise<number>
  create(args: PrismaArgs): Promise<Row>
  update(args: PrismaArgs): Promise<Row>
  delete(args: PrismaArgs): Promise<Row>
}

export interface CmsPrismaTx {
  cmsPage: CmsDelegate<CmsPageRow>
  cmsBlock: CmsDelegate<CmsBlockRow>
  cmsContent: CmsDelegate<CmsContentRow>
  cmsAuditLog: CmsDelegate<CmsAuditLogRow>
}

export interface CmsPrismaClient extends CmsPrismaTx {
  $transaction<T>(fn: (tx: CmsPrismaTx) => Promise<T>): Promise<T>
}

/** Prisma error codes used by core. */
export const isPrismaError = (error: unknown, code: 'P2002' | 'P2003' | 'P2025'): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: unknown }).code === code
