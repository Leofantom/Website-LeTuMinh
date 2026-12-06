import { CMS_STORAGE, type CmsStorageAdapter, HtmlSanitizer } from '@mini-cms/core'
import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common'
import type { Prisma } from '../../generated/prisma'
import { PrismaService } from '../prisma'
import type { Article, Category, Library, Music, Poem, Section, Song } from '../site/library/content'
import {
  type ArticleData,
  DATA_SCHEMA,
  type EntryInput,
  type Kind,
  KIND_LABEL,
  type SongData,
  categoryInput,
  entryInput,
  listQuery,
  orderInput,
  sectionInput,
} from './library.types'
import { buildScore } from './score'
import { autoExcerpt, normalizePoemHtml, plainText, readingMinutes, slugify } from './text'

const DEFAULT_SECTIONS: Record<Kind, { title: string; intro: string }> = {
  poem: { title: 'Thơ', intro: '' },
  article: { title: 'Bài viết', intro: '' },
  song: { title: 'Nhạc', intro: '' },
}
const MAX_REVISIONS = 30

/** Columns for lists: never the score texts. */
const SUMMARY = {
  id: true,
  kind: true,
  slug: true,
  title: true,
  status: true,
  categoryId: true,
  displayOrder: true,
  date: true,
  data: true,
  publishedAt: true,
  updatedAt: true,
  createdAt: true,
} satisfies Prisma.LibEntrySelect

type EntryRow = Prisma.LibEntryGetPayload<object>

const parse = <T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: { message: string; path: PropertyKey[] }[] } } }, raw: unknown): T => {
  const r = schema.safeParse(raw)
  if (r.success) return r.data
  const issue = r.error.issues[0]
  throw new BadRequestException({ message: issue?.message ?? 'Dữ liệu không hợp lệ.', field: issue?.path.join('.') })
}

const asRecord = (v: Prisma.JsonValue) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

@Injectable()
export class LibraryService {
  private cache: Library | null = null

  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(HtmlSanitizer) private readonly sanitizer: HtmlSanitizer,
    @Inject(CMS_STORAGE) private readonly storage: CmsStorageAdapter,
  ) {}

  private changed() {
    this.cache = null
  }

  /** After the whole database was replaced (restore from a backup). */
  clearCache() {
    this.changed()
  }

  // ------------------------------------------------------------ sections

  async section(kind: Kind) {
    const row = await this.db.libSection.findUnique({ where: { kind } })
    return row ? { title: row.title, intro: row.intro } : DEFAULT_SECTIONS[kind]
  }

  async saveSection(kind: Kind, raw: unknown) {
    const input = parse(sectionInput, raw)
    await this.db.libSection.upsert({ where: { kind }, create: { kind, ...input }, update: input })
    this.changed()
    return input
  }

  // ------------------------------------------------------------ categories

  async categories(kind: Kind) {
    const [rows, counts] = await Promise.all([
      this.db.libCategory.findMany({ where: { kind }, orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] }),
      this.db.libEntry.groupBy({ by: ['categoryId', 'status'], where: { kind }, _count: { _all: true } }),
    ])
    const count = (id: string, status?: string) =>
      counts.filter((c) => c.categoryId === id && (!status || c.status === status)).reduce((n, c) => n + c._count._all, 0)
    return rows.map((c) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      description: c.description,
      isVisible: c.isVisible,
      displayOrder: c.displayOrder,
      total: count(c.id),
      published: count(c.id, 'published'),
    }))
  }

  private async uniqueCategorySlug(kind: Kind, wanted: string, title: string, exceptId?: string) {
    const slug = wanted || slugify(title)
    if (!slug) throw new BadRequestException({ message: 'Không tạo được đường dẫn từ tên này, vui lòng nhập đường dẫn.', field: 'slug' })
    const other = await this.db.libCategory.findFirst({ where: { kind, slug, ...(exceptId ? { NOT: { id: exceptId } } : {}) } })
    if (other) throw new ConflictException({ message: `Đường dẫn "${slug}" đã được dùng cho "${other.title}".`, field: 'slug' })
    return slug
  }

  async createCategory(kind: Kind, raw: unknown) {
    const input = parse(categoryInput, raw)
    const slug = await this.uniqueCategorySlug(kind, input.slug, input.title)
    const last = await this.db.libCategory.findFirst({ where: { kind }, orderBy: { displayOrder: 'desc' } })
    const row = await this.db.libCategory.create({ data: { kind, ...input, slug, displayOrder: (last?.displayOrder ?? -1) + 1 } })
    this.changed()
    return row
  }

  private async categoryOrThrow(id: string) {
    const row = await this.db.libCategory.findUnique({ where: { id } })
    if (!row) throw new NotFoundException({ message: 'Không tìm thấy chuyên mục.' })
    return row
  }

  async updateCategory(id: string, raw: unknown) {
    const current = await this.categoryOrThrow(id)
    const input = parse(categoryInput, raw)
    const slug = await this.uniqueCategorySlug(current.kind as Kind, input.slug, input.title, id)
    const row = await this.db.libCategory.update({ where: { id }, data: { ...input, slug } })
    this.changed()
    return row
  }

  async deleteCategory(id: string, moveTo?: string) {
    const current = await this.categoryOrThrow(id)
    const count = await this.db.libEntry.count({ where: { categoryId: id } })
    if (count) {
      if (!moveTo) throw new ConflictException({ message: `Chuyên mục còn ${count} bài, hãy chọn nơi chuyển các bài này sang.`, count })
      const target = await this.categoryOrThrow(moveTo)
      if (target.kind !== current.kind || target.id === id) throw new BadRequestException({ message: 'Chuyên mục chuyển sang không hợp lệ.' })
      const last = await this.db.libEntry.findFirst({ where: { categoryId: target.id }, orderBy: { displayOrder: 'desc' } })
      const moving = await this.db.libEntry.findMany({ where: { categoryId: id }, orderBy: { displayOrder: 'asc' }, select: { id: true } })
      const start = (last?.displayOrder ?? -1) + 1
      await this.db.$transaction([
        ...moving.map((e, i) =>
          this.db.libEntry.update({ where: { id: e.id }, data: current.kind === 'song' ? { categoryId: target.id } : { categoryId: target.id, displayOrder: start + i } }),
        ),
        this.db.libCategory.delete({ where: { id } }),
      ])
    } else await this.db.libCategory.delete({ where: { id } })
    this.changed()
    return { moved: count }
  }

  async reorderCategories(kind: Kind, raw: unknown) {
    const { ids } = parse(orderInput, raw)
    const rows = await this.db.libCategory.findMany({ where: { kind }, select: { id: true } })
    if (rows.length !== ids.length || rows.some((r) => !ids.includes(r.id))) throw new BadRequestException({ message: 'Danh sách đã thay đổi, vui lòng tải lại trang.' })
    await this.db.$transaction(ids.map((id, i) => this.db.libCategory.update({ where: { id }, data: { displayOrder: i } })))
    this.changed()
    return this.categories(kind)
  }

  // ------------------------------------------------------------ entries

  private summary(e: Pick<EntryRow, keyof typeof SUMMARY>, categories: Map<string, string>) {
    const data = asRecord(e.data)
    const lyrics = asRecord((data.lyrics ?? null) as Prisma.JsonValue)
    const verses = Array.isArray(lyrics.verses) ? (lyrics.verses as string[]).filter((v) => v.trim()).length : 0
    return {
      id: e.id,
      kind: e.kind,
      slug: e.slug,
      title: e.title,
      status: e.status,
      categoryId: e.categoryId,
      categoryTitle: categories.get(e.categoryId) ?? '',
      displayOrder: e.displayOrder,
      date: e.date,
      updatedAt: e.updatedAt,
      publishedAt: e.publishedAt,
      coverUrl: typeof data.coverKey === 'string' && data.coverKey ? this.storage.getPublicUrl(data.coverKey) : null,
      excerptOnly: data.excerptOnly === true,
      original: typeof data.original === 'string' ? data.original : null,
      verses,
      hasVideo: typeof data.video === 'string' && data.video.length > 0,
    }
  }

  async list(kind: Kind, raw: unknown) {
    const q = parse(listQuery, raw)
    const where: Prisma.LibEntryWhereInput = {
      kind,
      ...(q.category ? { categoryId: q.category } : {}),
      ...(q.status ? { status: q.status } : {}),
      ...(q.q ? { OR: [{ title: { contains: q.q, mode: 'insensitive' } }, { slug: { contains: slugify(q.q) || q.q } }] } : {}),
    }
    const cats = await this.db.libCategory.findMany({ where: { kind }, select: { id: true, title: true, displayOrder: true } })
    const catOrder = new Map(cats.map((c) => [c.id, c.displayOrder]))
    const [total, rows, scored] = await Promise.all([
      this.db.libEntry.count({ where }),
      this.db.libEntry.findMany({ where, select: SUMMARY }),
      kind === 'song' ? this.db.libEntry.findMany({ where: { ...where, scoreBase: { not: null } }, select: { id: true } }) : Promise.resolve([]),
    ])
    const hasScore = new Set(scored.map((s) => s.id))
    // Same order as the site: by category, then the order inside it (songs: one list).
    rows.sort((a, b) => (kind === 'song' ? 0 : (catOrder.get(a.categoryId) ?? 0) - (catOrder.get(b.categoryId) ?? 0)) || a.displayOrder - b.displayOrder || a.title.localeCompare(b.title))
    const names = new Map(cats.map((c) => [c.id, c.title]))
    const items = rows.slice((q.page - 1) * q.limit, q.page * q.limit).map((e) => ({ ...this.summary(e, names), hasScore: hasScore.has(e.id) }))
    return { items, total, page: q.page, limit: q.limit }
  }

  private async entryOrThrow(id: string) {
    const row = await this.db.libEntry.findUnique({ where: { id } })
    if (!row) throw new NotFoundException({ message: 'Không tìm thấy bài này, có thể đã bị xoá.' })
    return row
  }

  private detail(row: EntryRow) {
    const data = asRecord(row.data)
    return {
      id: row.id,
      kind: row.kind,
      slug: row.slug,
      title: row.title,
      status: row.status,
      categoryId: row.categoryId,
      date: row.date,
      body: row.body,
      data,
      coverUrl: typeof data.coverKey === 'string' && data.coverKey ? this.storage.getPublicUrl(data.coverKey) : null,
      hasScore: row.scoreBase !== null,
      publishedAt: row.publishedAt,
      updatedAt: row.updatedAt,
      createdAt: row.createdAt,
    }
  }

  async get(id: string) {
    return this.detail(await this.entryOrThrow(id))
  }

  async scoreBase(id: string) {
    const row = await this.db.libEntry.findUnique({ where: { id }, select: { scoreBase: true } })
    if (!row) throw new NotFoundException({ message: 'Không tìm thấy bài này.' })
    return row.scoreBase
  }

  private async uniqueSlug(kind: Kind, wanted: string, title: string, exceptId?: string) {
    const base = wanted || slugify(title)
    if (!base) throw new BadRequestException({ message: 'Không tạo được đường dẫn từ tên này, vui lòng nhập đường dẫn.', field: 'slug' })
    const taken = async (s: string) => this.db.libEntry.findFirst({ where: { kind, slug: s, ...(exceptId ? { NOT: { id: exceptId } } : {}) }, select: { title: true } })
    if (wanted) {
      const other = await taken(wanted)
      if (other) throw new ConflictException({ message: `Đường dẫn "${wanted}" đã được dùng cho "${other.title}".`, field: 'slug' })
      return wanted
    }
    // Generated from the title: add -2, -3… when taken.
    for (let n = 1; ; n++) {
      const s = n === 1 ? base : `${base}-${n}`
      if (!(await taken(s))) return s
    }
  }

  /** Validates and normalizes what the editor sends; computes the published score for songs. */
  private async prepare(kind: Kind, raw: unknown, current?: EntryRow) {
    const input: EntryInput = parse(entryInput, raw)
    const category = await this.db.libCategory.findUnique({ where: { id: input.categoryId } })
    if (!category || category.kind !== kind) throw new BadRequestException({ message: 'Vui lòng chọn chuyên mục.', field: 'categoryId' })
    const data = parse(DATA_SCHEMA[kind], input.data ?? {}) as Record<string, unknown>
    let body = ''
    if (kind === 'article') {
      body = this.sanitizer.sanitize(input.body).trim()
      if (!plainText(body) && !/<img\b/i.test(body)) throw new BadRequestException({ message: 'Bài viết chưa có nội dung.', field: 'body' })
    }
    if (kind === 'poem') {
      body = this.sanitizer.sanitize(normalizePoemHtml(this.sanitizer.sanitize(input.body)))
      if (!plainText(body)) throw new BadRequestException({ message: 'Bài thơ chưa có nội dung.', field: 'body' })
    }
    const slug = await this.uniqueSlug(kind, input.slug, input.title, current?.id)
    const out: Prisma.LibEntryUncheckedUpdateInput & { title: string; slug: string; categoryId: string } = {
      title: input.title,
      slug,
      categoryId: category.id,
      date: input.date,
      body,
      data: data as Prisma.InputJsonValue,
    }
    if (kind === 'song') {
      const scoreBase = input.scoreBase === undefined ? (current?.scoreBase ?? null) : input.scoreBase
      if (scoreBase) {
        const song = data as SongData
        try {
          out.score = buildScore(scoreBase, song.lyrics, song.tempo).xml
        } catch (e) {
          throw new BadRequestException({ message: (e as Error).message, field: 'scoreBase' })
        }
      } else out.score = null
      out.scoreBase = scoreBase
    }
    return out
  }

  private async snapshot(row: EntryRow, actorId: string) {
    const { id, kind, slug, title, status, categoryId, date, body, data, scoreBase } = row
    await this.db.libRevision.create({
      data: { entryId: id, actorId, snapshot: { kind, slug, title, status, categoryId, date, body, data, scoreBase } as Prisma.InputJsonValue },
    })
    const old = await this.db.libRevision.findMany({ where: { entryId: id }, orderBy: { createdAt: 'desc' }, skip: MAX_REVISIONS, select: { id: true } })
    if (old.length) await this.db.libRevision.deleteMany({ where: { id: { in: old.map((r) => r.id) } } })
  }

  async create(kind: Kind, raw: unknown, actorId: string, publish = false) {
    const data = await this.prepare(kind, raw)
    const edge = await this.db.libEntry.aggregate({
      where: kind === 'song' ? { kind } : { categoryId: data.categoryId },
      _max: { displayOrder: true },
      _min: { displayOrder: true },
    })
    // Newest article first; poems and songs are added at the end of their list.
    const displayOrder = kind === 'article' ? (edge._min.displayOrder ?? 1) - 1 : (edge._max.displayOrder ?? -1) + 1
    const row = await this.db.libEntry.create({
      data: {
        ...(data as Prisma.LibEntryUncheckedCreateInput),
        kind,
        displayOrder,
        status: publish ? 'published' : 'draft',
        publishedAt: publish ? new Date() : null,
        createdBy: actorId,
        updatedBy: actorId,
      },
    })
    await this.snapshot(row, actorId)
    this.changed()
    return this.detail(row)
  }

  async update(id: string, raw: unknown, actorId: string) {
    const current = await this.entryOrThrow(id)
    const data = await this.prepare(current.kind as Kind, raw, current)
    const moved = data.categoryId !== current.categoryId && current.kind !== 'song'
    if (moved) {
      const last = await this.db.libEntry.aggregate({ where: { categoryId: data.categoryId }, _max: { displayOrder: true } })
      data.displayOrder = (last._max.displayOrder ?? -1) + 1
    }
    const row = await this.db.libEntry.update({ where: { id }, data: { ...data, updatedBy: actorId } })
    await this.snapshot(row, actorId)
    this.changed()
    return this.detail(row)
  }

  async setStatus(id: string, status: 'draft' | 'published', actorId: string) {
    const current = await this.entryOrThrow(id)
    const row = await this.db.libEntry.update({
      where: { id },
      data: { status, updatedBy: actorId, ...(status === 'published' && !current.publishedAt ? { publishedAt: new Date() } : {}) },
    })
    this.changed()
    return this.detail(row)
  }

  async remove(id: string) {
    await this.entryOrThrow(id)
    await this.db.libEntry.delete({ where: { id } })
    this.changed()
    return { deleted: true }
  }

  async reorder(kind: Kind, raw: unknown) {
    const { ids } = parse(orderInput, raw)
    const rows = await this.db.libEntry.findMany({ where: { id: { in: ids } }, select: { id: true, kind: true, categoryId: true, displayOrder: true } })
    if (rows.length !== ids.length || rows.some((r) => r.kind !== kind)) throw new BadRequestException({ message: 'Danh sách đã thay đổi, vui lòng tải lại trang.' })
    if (kind !== 'song' && new Set(rows.map((r) => r.categoryId)).size > 1) throw new BadRequestException({ message: 'Chỉ sắp xếp được các bài trong cùng một chuyên mục.' })
    // The given entries take the positions they already occupy, in the new order; others do not move.
    const slots = rows.map((r) => r.displayOrder).sort((a, b) => a - b)
    const unique = new Set(slots).size === slots.length
    const positions = unique ? slots : slots.map((_, i) => (slots[0] ?? 0) + i)
    await this.db.$transaction(ids.map((id, i) => this.db.libEntry.update({ where: { id }, data: { displayOrder: positions[i]! } })))
    this.changed()
    return { ok: true }
  }

  async revisions(id: string) {
    await this.entryOrThrow(id)
    const rows = await this.db.libRevision.findMany({ where: { entryId: id }, orderBy: { createdAt: 'desc' } })
    return rows.map((r) => {
      const s = asRecord(r.snapshot)
      return { id: r.id, createdAt: r.createdAt, title: String(s.title ?? ''), status: String(s.status ?? '') }
    })
  }

  async restore(id: string, revisionId: string, actorId: string) {
    const current = await this.entryOrThrow(id)
    const rev = await this.db.libRevision.findFirst({ where: { id: revisionId, entryId: id } })
    if (!rev) throw new NotFoundException({ message: 'Không tìm thấy phiên bản này.' })
    const s = asRecord(rev.snapshot)
    const categoryExists = await this.db.libCategory.findFirst({ where: { id: String(s.categoryId), kind: current.kind } })
    return this.update(
      id,
      {
        title: s.title,
        slug: s.slug,
        categoryId: categoryExists ? s.categoryId : current.categoryId,
        date: s.date,
        body: s.body,
        data: s.data,
        scoreBase: (s.scoreBase as string | null | undefined) ?? null,
      },
      actorId,
    )
  }

  async overview() {
    const [groups, recent] = await Promise.all([
      this.db.libEntry.groupBy({ by: ['kind', 'status'], _count: { _all: true } }),
      this.db.libEntry.findMany({ orderBy: { updatedAt: 'desc' }, take: 12, select: SUMMARY }),
    ])
    const cats = await this.db.libCategory.findMany({ select: { id: true, title: true } })
    const names = new Map(cats.map((c) => [c.id, c.title]))
    const counts = Object.fromEntries(
      (['poem', 'article', 'song'] as const).map((k) => [
        k,
        {
          published: groups.find((g) => g.kind === k && g.status === 'published')?._count._all ?? 0,
          draft: groups.find((g) => g.kind === k && g.status === 'draft')?._count._all ?? 0,
          categories: 0,
        },
      ]),
    ) as Record<Kind, { published: number; draft: number; categories: number }>
    for (const c of await this.db.libCategory.groupBy({ by: ['kind'], _count: { _all: true } })) if (counts[c.kind as Kind]) counts[c.kind as Kind].categories = c._count._all
    return { counts, recent: recent.map((e) => this.summary(e, names)) }
  }

  // ------------------------------------------------------------ public site

  private toPoem(e: EntryRow): Poem {
    return { slug: e.slug, title: e.title, date: e.date, html: e.body }
  }

  private toArticle(e: EntryRow): Article {
    const d = asRecord(e.data) as Partial<ArticleData>
    return {
      slug: e.slug,
      title: e.title,
      date: e.date,
      author: d.author ?? null,
      source: d.sourceName || d.sourceUrl ? { name: d.sourceName ?? undefined, url: d.sourceUrl ?? undefined } : null,
      cover: d.coverKey ? this.storage.getPublicUrl(d.coverKey) : null,
      excerpt: d.excerpt || autoExcerpt(e.body),
      minutes: readingMinutes(e.body),
      html: e.body,
      excerptOnly: d.excerptOnly === true,
    }
  }

  private toSong(e: EntryRow, group: string, scoreUrl: string | null): Song {
    const d = asRecord(e.data) as Partial<SongData>
    return {
      slug: e.slug,
      group,
      title: e.title,
      original: d.original ?? null,
      composer: d.composer ?? null,
      credit: d.credit ?? '',
      page: d.page ?? null,
      score: scoreUrl,
      note: d.note ?? null,
      video: d.video ?? null,
    }
  }

  /** Published content as the site shows it; `draft` replaces (or adds) one entry for a preview. */
  async publicLibrary(draft?: { kind: Kind; entry: EntryRow; scoreUrl?: string | null }): Promise<Library> {
    if (!draft && this.cache) return this.cache
    const [sections, cats, rows] = await Promise.all([
      Promise.all((['poem', 'article', 'song'] as const).map((k) => this.section(k))),
      this.db.libCategory.findMany({ where: { isVisible: true }, orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] }),
      this.db.libEntry.findMany({
        where: { status: 'published', category: { isVisible: true } },
        orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
        select: { ...SUMMARY, body: true, createdBy: true, updatedBy: true },
      }),
    ])
    let entries = rows.map((r) => ({ ...r, score: null, scoreBase: null })) as EntryRow[]
    if (draft) entries = [...entries.filter((e) => e.id !== draft.entry.id), draft.entry].sort((a, b) => a.displayOrder - b.displayOrder)
    const scored = new Set((await this.db.libEntry.findMany({ where: { kind: 'song', status: 'published', score: { not: null } }, select: { id: true } })).map((r) => r.id))
    const version = (e: EntryRow) => e.updatedAt.getTime().toString(36)

    const section = <T>(kind: Kind, i: number, map: (e: EntryRow) => T): Section<T> => ({
      title: sections[i]!.title,
      intro: sections[i]!.intro,
      categories: cats
        .filter((c) => c.kind === kind)
        .map((c): Category<T> => ({ slug: c.slug, title: c.title, description: c.description, items: entries.filter((e) => e.categoryId === c.id).map(map) }))
        .filter((c) => c.items.length > 0),
    })
    const songCats = cats.filter((c) => c.kind === 'song')
    const songs = entries.filter((e) => e.kind === 'song' && songCats.some((c) => c.id === e.categoryId))
    const music: Music = {
      title: sections[2]!.title,
      intro: sections[2]!.intro,
      groups: songCats.filter((c) => songs.some((s) => s.categoryId === c.id)).map((c) => ({ slug: c.slug, title: c.title })),
      songs: songs.map((e) => {
        const isDraft = draft?.entry.id === e.id
        const url = isDraft ? (draft.scoreUrl ?? null) : scored.has(e.id) ? `/nhac/${e.slug}/ban-nhac.musicxml?v=${version(e)}` : null
        return this.toSong(e, songCats.find((c) => c.id === e.categoryId)?.slug ?? '', url)
      }),
    }
    const lib: Library = {
      poetry: section('poem', 0, (e) => this.toPoem(e)),
      writing: section('article', 1, (e) => this.toArticle(e)),
      music,
    }
    if (!draft) this.cache = lib
    return lib
  }

  async publicScore(slug: string) {
    const row = await this.db.libEntry.findFirst({ where: { kind: 'song', slug, status: 'published', category: { isVisible: true } }, select: { score: true } })
    return row?.score ?? null
  }

  /** Builds an unsaved entry from the editor's current form so the preview shows exactly what would be saved. */
  async draftEntry(kind: Kind, raw: unknown, id?: string): Promise<{ entry: EntryRow; score: string | null }> {
    const current = id ? await this.db.libEntry.findUnique({ where: { id } }) : null
    const payload = { ...(raw as object), slug: (raw as { slug?: string }).slug || current?.slug || 'xem-truoc' }
    const data = await this.prepare(kind, payload, current ?? undefined).catch(async (e: unknown) => {
      // A slug clash must not block a preview.
      if (e instanceof ConflictException) return this.prepare(kind, { ...payload, slug: '' }, current ?? undefined)
      throw e
    })
    const now = new Date()
    const entry = {
      id: current?.id ?? '00000000-0000-4000-8000-000000000000',
      kind,
      status: 'published',
      displayOrder: current?.displayOrder ?? Number.MAX_SAFE_INTEGER,
      publishedAt: current?.publishedAt ?? now,
      createdBy: current?.createdBy ?? '',
      updatedBy: current?.updatedBy ?? '',
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
      scoreBase: null,
      score: null,
      ...data,
      date: (data.date as string | null) ?? null,
      body: String(data.body ?? ''),
      data: data.data as Prisma.JsonValue,
    } as EntryRow
    return { entry, score: (data.score as string | null | undefined) ?? null }
  }

  label(kind: Kind) {
    return KIND_LABEL[kind]
  }
}
