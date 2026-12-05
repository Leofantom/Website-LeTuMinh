/**
 * Imports the Thơ / Bài viết / Nhạc content prepared from the Google Drive documents into the CMS.
 *
 *   pnpm --filter letuminh-api db:import-library            (only when the library is still empty)
 *   pnpm --filter letuminh-api db:import-library -- --force (deletes the library first)
 *
 * Reads LIBRARY_DIR (default .data/library-mock: content.json + img/) and SCORE_DIR (default .data/drive-src:
 * omr3/*.mxl recognized scores, omr2/lyrics/*.txt proofread lyrics, omr2/out/*.musicxml for the tempo).
 */
import 'reflect-metadata'
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { inflateRawSync } from 'node:zlib'
import { CMS_STORAGE, type CmsStorageAdapter, HtmlSanitizer } from '@mini-cms/core'
import { NestFactory } from '@nestjs/core'
import { JSDOM } from 'jsdom'
import sharp from 'sharp'
import { AppModule } from '../src/app.module'
import { ADMIN_ACTOR } from '../src/auth/session'
import { APP_DIR, loadEnv } from '../src/env'
import { buildScore, parseMusicXml } from '../src/library/score'
import { autoExcerpt, normalizePoemHtml } from '../src/library/text'
import { PrismaService } from '../src/prisma'
import { serializeScore } from '../src/shared/score/check'
import { cleanRecognizedScore } from '../src/shared/score/lyrics'
import { readScoreFile } from '../src/shared/score/mxl'
import { esc } from '../src/site/html'
import { parseLyricsFile } from './library/lyrics-file'

interface MockBlock { type: 'p' | 'h' | 'img'; text?: string; src?: string }
interface MockPoem { slug: string; title: string; date: string | null; stanzas: string[][] }
interface MockArticle {
  slug: string
  title: string
  date: string | null
  author: string | null
  source: { name?: string; url?: string } | null
  cover: string | null
  excerpt: string
  blocks: MockBlock[]
  excerptOnly?: boolean
}
interface MockSong { slug: string; group: string; title: string; original: string | null; composer: string | null; credit: string; page: number; note: string | null; video?: string | null }
interface MockCategory<T> { slug: string; title: string; description: string; items: T[] }
interface Mock {
  poetry: { title: string; intro: string; categories: MockCategory<MockPoem>[] }
  writing: { title: string; intro: string; categories: MockCategory<MockArticle>[] }
  music: { title: string; intro: string; groups: { slug: string; title: string }[]; songs: MockSong[] }
}

const LIB = process.env.LIBRARY_DIR ?? resolve(APP_DIR, '../../.data/library-mock')
const SCORES = process.env.SCORE_DIR ?? resolve(APP_DIR, '../../.data/drive-src')

const bare = (s: string) => s.normalize('NFD').replace(/[^\p{L}]/gu, '').toLowerCase().replace(/đ/g, 'd')

/** Same markup the site used for the documents: drop a first line that repeats the title, italicize "(…)" lines. */
const poemHtml = (p: MockPoem) => {
  const [first = [], ...rest] = p.stanzas
  const line = first[0] ?? ''
  const head = line === line.toUpperCase() && bare(line) === bare(p.title) ? first.slice(1) : first
  return normalizePoemHtml(
    (head.length ? [head, ...rest] : rest)
      .map((st) => `<p>${st.map((l) => (/^\(.*\)$/.test(l.trim()) ? `<em>${esc(l)}</em>` : esc(l))).join('<br>')}</p>`)
      .join(''),
  )
}

const articleBlockHtml = (b: MockBlock, image: (src: string) => string) => {
  if (b.type === 'img') return `<figure><img src="${esc(image(b.src!))}" alt=""></figure>`
  const text = b.text ?? ''
  if (b.type === 'h') return `<h2>${esc(text)}</h2>`
  return `<p>${esc(text).replace(/\n+/g, '<br>')}</p>`
}

const main = async () => {
  loadEnv()
  const force = process.argv.includes('--force')
  const mock = JSON.parse(readFileSync(resolve(LIB, 'content.json'), 'utf8')) as Mock
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] })
  const db = app.get(PrismaService)
  const storage = app.get<CmsStorageAdapter>(CMS_STORAGE)
  const sanitizer = app.get(HtmlSanitizer)

  if (await db.libEntry.count()) {
    if (!force) {
      console.log('Thư viện đã có nội dung, không nhập lại. Thêm --force để xoá và nhập lại từ đầu.')
      return app.close()
    }
    await db.libEntry.deleteMany()
    await db.libCategory.deleteMany()
    await db.libSection.deleteMany()
  }

  const uploaded = new Map<string, string>()
  const image = async (src: string) => {
    const known = uploaded.get(src)
    if (known) return known
    const key = `cms/content/lib-${randomUUID()}.webp`
    const body = await sharp(readFileSync(resolve(LIB, src))).rotate().resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer()
    await storage.putObject({ key, body, contentType: 'image/webp' })
    uploaded.set(src, key)
    return key
  }

  const base = { createdBy: ADMIN_ACTOR.id, updatedBy: ADMIN_ACTOR.id, status: 'published', publishedAt: new Date() }
  const category = (kind: string, c: { slug: string; title: string; description?: string }, i: number) =>
    db.libCategory.create({ data: { kind, slug: c.slug, title: c.title, description: c.description ?? '', displayOrder: i } })

  await db.libSection.createMany({
    data: [
      { kind: 'poem', title: mock.poetry.title, intro: mock.poetry.intro },
      { kind: 'article', title: mock.writing.title, intro: mock.writing.intro },
      { kind: 'song', title: mock.music.title, intro: mock.music.intro },
    ],
  })

  let poems = 0
  for (const [i, c] of mock.poetry.categories.entries()) {
    const cat = await category('poem', c, i)
    for (const [k, p] of c.items.entries()) {
      await db.libEntry.create({ data: { ...base, kind: 'poem', categoryId: cat.id, slug: p.slug, title: p.title, date: p.date, displayOrder: k, body: sanitizer.sanitize(poemHtml(p)), data: {} } })
      poems++
    }
  }

  let articles = 0
  const slugs = new Set<string>()
  for (const [i, c] of mock.writing.categories.entries()) {
    const cat = await category('article', c, i)
    for (const [k, a] of c.items.entries()) {
      const blocks = a.blocks[0]?.type === 'img' && a.cover ? a.blocks.slice(1) : a.blocks
      const keys = new Map<string, string>()
      for (const b of blocks) if (b.type === 'img') keys.set(b.src!, storage.getPublicUrl(await image(b.src!)))
      const coverKey = a.cover ? await image(a.cover) : null
      const body = sanitizer.sanitize(blocks.map((b) => articleBlockHtml(b, (src) => keys.get(src)!)).join('\n'))
      const excerpt = a.excerpt.replace(/\s+/g, ' ').trim()
      await db.libEntry.create({
        data: {
          ...base,
          kind: 'article',
          categoryId: cat.id,
          slug: slugs.has(a.slug) ? `${a.slug}-${c.slug}` : a.slug,
          title: a.title,
          date: a.date,
          displayOrder: k,
          body,
          data: {
            author: a.author,
            sourceName: a.source?.name ?? null,
            sourceUrl: a.source?.url ?? null,
            excerpt: excerpt === autoExcerpt(body) ? null : excerpt,
            excerptOnly: a.excerptOnly === true,
            coverKey,
          },
        },
      })
      slugs.add(a.slug)
      articles++
    }
  }

  const groups = new Map<string, string>()
  for (const [i, g] of mock.music.groups.entries()) groups.set(g.slug, (await category('song', g, i)).id)
  let songs = 0
  for (const [k, s] of mock.music.songs.entries()) {
    const mxl = resolve(SCORES, 'omr3', `${s.slug}.mxl`)
    const lyricsFile = resolve(SCORES, 'omr2', 'lyrics', `${s.slug}.txt`)
    const lyrics = existsSync(lyricsFile) ? parseLyricsFile(readFileSync(lyricsFile, 'utf8')) : { verses: [], slurMode: 'auto' as const }
    let scoreBase: string | null = null
    let score: string | null = null
    let tempo: number | null = null
    if (existsSync(mxl)) {
      const doc = parseMusicXml(await readScoreFile(new Uint8Array(readFileSync(mxl)), async (b) => new Uint8Array(inflateRawSync(b))))
      cleanRecognizedScore(doc)
      scoreBase = serializeScore(doc, new (new JSDOM('').window.XMLSerializer)())
      const out = resolve(SCORES, 'omr2', 'out', `${s.slug}.musicxml`)
      if (existsSync(out)) tempo = Number(readFileSync(out, 'utf8').match(/<per-minute>(\d+)<\/per-minute>/)?.[1]) || null
      score = buildScore(scoreBase, lyrics, tempo).xml
    }
    await db.libEntry.create({
      data: {
        ...base,
        kind: 'song',
        categoryId: groups.get(s.group)!,
        slug: s.slug,
        title: s.title,
        displayOrder: k,
        data: { original: s.original, composer: s.composer, credit: s.credit, page: s.page, note: s.note, video: s.video ?? null, tempo, lyrics: { verses: lyrics.verses, slurMode: lyrics.slurMode } },
        scoreBase,
        score,
      },
    })
    songs++
  }

  console.log(`Đã nhập ${poems} bài thơ, ${articles} bài viết (${uploaded.size} ảnh), ${songs} bài hát.`)
  await app.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
