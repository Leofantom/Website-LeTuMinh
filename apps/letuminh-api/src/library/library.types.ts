import { z } from 'zod'

export const KINDS = ['poem', 'article', 'song'] as const
export type Kind = (typeof KINDS)[number]
export const isKind = (v: unknown): v is Kind => KINDS.includes(v as Kind)

export const KIND_LABEL: Record<Kind, { one: string; many: string; category: string }> = {
  poem: { one: 'bài thơ', many: 'Thơ', category: 'tập thơ' },
  article: { one: 'bài viết', many: 'Bài viết', category: 'chuyên mục' },
  song: { one: 'bài hát', many: 'Nhạc', category: 'nhóm' },
}

export const STATUSES = ['draft', 'published'] as const
export type Status = (typeof STATUSES)[number]

const text = (max: number) => z.string().trim().max(max)
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => v || null)
const slug = z
  .string()
  .trim()
  .max(90)
  .regex(/^([a-z0-9]+(-[a-z0-9]+)*)?$/, 'Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang (ví dụ: dan-seu).')

export const dateSchema = z
  .string()
  .trim()
  .regex(/^(\d{4})(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/, 'Ngày không hợp lệ.')
  .nullish()
  .transform((v) => v || null)

const httpUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => !v || /^https?:\/\/\S+$/i.test(v), 'Đường link phải bắt đầu bằng http:// hoặc https://')
  .nullish()
  .transform((v) => v || null)

export const articleData = z.object({
  author: optText(120),
  sourceName: optText(160),
  sourceUrl: httpUrl,
  excerpt: optText(600),
  excerptOnly: z.boolean().default(false),
  coverKey: optText(512),
})

export const songLyrics = z.object({
  verses: z.array(z.string().max(20_000)).max(12).default([]),
  slurMode: z.enum(['auto', 'noslur', 'slur2']).default('auto'),
})

export const songData = z.object({
  original: optText(200),
  composer: optText(200),
  credit: optText(300),
  page: z.number().int().min(1).max(9999).nullish().transform((v) => v ?? null),
  note: optText(300),
  video: httpUrl,
  tempo: z.number().int().min(20).max(240).nullish().transform((v) => v ?? null),
  lyrics: songLyrics.default({ verses: [], slurMode: 'auto' }),
})

export const poemData = z.object({}).passthrough().transform(() => ({}))

export const DATA_SCHEMA = { poem: poemData, article: articleData, song: songData } as const
export type ArticleData = z.infer<typeof articleData>
export type SongData = z.infer<typeof songData>

export const entryInput = z.object({
  title: text(200).min(1, 'Vui lòng nhập tên.'),
  slug: slug.default(''),
  categoryId: z.string().uuid('Vui lòng chọn chuyên mục.'),
  date: dateSchema,
  body: z.string().max(2_000_000).default(''),
  data: z.unknown().default({}),
  /** Song only. undefined: keep the current score; null: remove it; string: new MusicXML. */
  scoreBase: z.string().max(12_000_000).nullable().optional(),
})
export type EntryInput = z.infer<typeof entryInput>

export const categoryInput = z.object({
  title: text(120).min(1, 'Vui lòng nhập tên.'),
  slug: slug.default(''),
  description: text(1000).default(''),
  isVisible: z.boolean().default(true),
})

export const sectionInput = z.object({ title: text(120).min(1, 'Vui lòng nhập tiêu đề.'), intro: text(1000).default('') })

export const orderInput = z.object({ ids: z.array(z.string().uuid()).min(1).max(2000) })

export const listQuery = z.object({
  category: z.string().uuid().optional(),
  status: z.enum(STATUSES).optional(),
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(50),
})
