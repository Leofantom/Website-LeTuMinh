import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import type { INestApplication } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/configure-app'
import { PrismaService } from '../src/prisma'

let app: INestApplication
let cookie = ''
const http = () => request(app.getHttpServer())
const api = (method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string) => http()[method](`/api/library${path}`).set('Cookie', cookie)

const note = (step: string, octave = 4) => `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>1</duration><voice>1</voice><type>quarter</type></note>`
const SCORE = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1"><part-list><score-part id="P1"><part-name>Voice</part-name></score-part></part-list>
<part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>${note('C')}${note('D')}${note('E')}${note('F')}</measure>
<measure number="2">${note('G')}${note('A')}${note('B')}${note('C', 5)}</measure></part></score-partwise>`

const cats: Record<string, string> = {}

beforeAll(async () => {
  execSync('npx prisma migrate deploy', { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: 'pipe' })
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.init()
  const db = app.get(PrismaService)
  await db.libEntry.deleteMany()
  await db.libCategory.deleteMany()
  await db.libSection.deleteMany()
  const res = await http().post('/api/auth/login').send({ email: 'admin@example.test', password: 'test-password-123' }).expect(200)
  cookie = String(res.headers['set-cookie']).split(';')[0]!
})
afterAll(() => app?.close())

const page = async (path: string, status = 200) => (await http().get(path).expect(status)).text

describe('library admin API', () => {
  it('requires a session', async () => {
    await http().get('/api/library/overview').expect(401)
    await http().get('/api/library/poem/categories').set('Cookie', 'ltm_session=abc').expect(401)
    await http().post('/xem-truoc').type('form').send({ payload: '{}' }).expect(401)
  })

  it('creates categories with unique slugs', async () => {
    for (const [kind, title] of [['poem', 'Thơ tình'], ['article', 'Du ký'], ['song', 'Dịch nhạc Nga']] as const) {
      const res = await api('post', `/${kind}/categories`).send({ title }).expect(201)
      cats[kind] = res.body.id
    }
    expect((await api('get', '/poem/categories').expect(200)).body[0]).toMatchObject({ slug: 'tho-tinh', total: 0, published: 0 })
    const clash = await api('post', '/poem/categories').send({ title: 'Khác', slug: 'tho-tinh' }).expect(409)
    expect(clash.body.message).toContain('tho-tinh')
    await api('post', '/poem/categories').send({ title: '' }).expect(400)
    await api('get', '/bad/categories').expect(400)
  })

  it('saves a poem as draft, then publishes it', async () => {
    const body = '<p>Dòng một</p><p>Dòng hai</p><p></p><p>Khổ hai <script>alert(1)</script></p>'
    const poem = (await api('post', '/poem/entries').send({ title: 'Mùa thu', categoryId: cats.poem, body }).expect(201)).body
    expect(poem).toMatchObject({ slug: 'mua-thu', status: 'draft' })
    expect(poem.body.replace(/\n/g, '')).toBe('<p>Dòng một<br>Dòng hai</p><p>Khổ hai</p>')
    expect(await page('/tho')).not.toContain('Mùa thu')

    await api('post', `/entries/${poem.id}/publish`).expect(200)
    const html = await page('/tho/tho-tinh')
    expect(html.replace(/\n\s*/g, '')).toContain('<div class="verse"><p>Dòng một<br>Dòng hai</p><p>Khổ hai</p></div>')
    expect(html).not.toContain('<script>alert')

    await api('post', `/entries/${poem.id}/unpublish`).expect(200)
    await page('/tho/tho-tinh', 404)
    await api('post', `/entries/${poem.id}/publish`).expect(200)
    await api('post', '/poem/entries').send({ title: 'Trống', categoryId: cats.poem, body: '<p> </p>' }).expect(400)
    await api('post', '/poem/entries').send({ title: 'Sai mục', categoryId: cats.article, body: '<p>a</p>' }).expect(400)
  })

  it('generates a free slug from the title and rejects a taken one', async () => {
    const second = (await api('post', '/poem/entries?publish=1').send({ title: 'Mùa thu', categoryId: cats.poem, body: '<p>Khác</p>' }).expect(201)).body
    expect(second.slug).toBe('mua-thu-2')
    const clash = await api('put', `/entries/${second.id}`).send({ title: 'Mùa thu', slug: 'mua-thu', categoryId: cats.poem, body: '<p>Khác</p>' }).expect(409)
    expect(clash.body).toMatchObject({ field: 'slug' })
    await api('put', `/entries/${second.id}`).send({ title: 'Mùa thu', slug: 'Mua Thu', categoryId: cats.poem, body: '<p>Khác</p>' }).expect(400)
  })

  it('reorders poems inside a category with the site following', async () => {
    const list = (await api('get', `/poem/entries?category=${cats.poem}`).expect(200)).body.items as { id: string; slug: string }[]
    expect(list.map((e) => e.slug)).toEqual(['mua-thu', 'mua-thu-2'])
    await api('put', '/poem/entries/order').send({ ids: [list[1]!.id, list[0]!.id] }).expect(200)
    const html = await page('/tho/tho-tinh')
    expect(html.indexOf('id="mua-thu-2"')).toBeLessThan(html.indexOf('id="mua-thu"'))
    await api('put', '/song/entries/order').send({ ids: [list[0]!.id] }).expect(400)
  })

  it('puts a new article first, sanitizes it and renders the excerpt and cover', async () => {
    const make = (title: string) =>
      api('post', '/article/entries?publish=1').send({
        title,
        categoryId: cats.article,
        date: '2024-11',
        body: `<h2>Mở đầu</h2><p>Nội dung <a href="javascript:alert(1)">xấu</a> và <a href="https://example.com" target="_blank">tốt</a>.</p><img src="x" onerror="alert(1)"><ul><li>Một</li></ul>`,
        data: { author: 'Khách mời', excerpt: null, coverKey: null },
      })
    await make('Bài cũ').expect(201)
    const article = (await make('Bài mới').expect(201)).body
    expect(article.body).not.toContain('javascript:')
    expect(article.body).not.toContain('onerror')
    expect(article.body).toContain('rel="noopener noreferrer"')
    const index = await page('/bai-viet/du-ky')
    expect(index.indexOf('Bài mới')).toBeLessThan(index.indexOf('Bài cũ'))
    const html = await page('/bai-viet/du-ky/bai-moi')
    expect(html).toContain('Khách mời · 11/2024')
    expect(html).toContain('<ul><li>Một</li></ul>')
    expect(html).toContain('<meta name="description" content="Mở đầu Nội dung xấu và tốt.')
    await api('post', '/article/entries').send({ title: 'Rỗng', categoryId: cats.article, body: '<p></p>' }).expect(400)
    await api('post', '/article/entries').send({ title: 'Link', categoryId: cats.article, body: '<p>a</p>', data: { sourceUrl: 'ftp://x' } }).expect(400)
  })

  it('builds the song score from the uploaded MusicXML, lyrics and tempo', async () => {
    const data = { credit: 'Lời Việt: Lê Tự Minh', tempo: 96, lyrics: { verses: ['Một hai ba bốn năm sáu bảy tám'], slurMode: 'auto' } }
    const song = (await api('post', '/song/entries?publish=1').send({ title: 'Chào mẹ', categoryId: cats.song, data, scoreBase: SCORE }).expect(201)).body
    expect(song.hasScore).toBe(true)
    const html = await page('/nhac/chao-me')
    const url = html.match(/data-score="([^"]+)"/)![1]!.replace(/&amp;/g, '&')
    const xml = await page(url)
    expect(xml.match(/<text>/g)).toHaveLength(8)
    expect(xml).toContain('<per-minute>96</per-minute>')
    expect((await api('get', `/entries/${song.id}/score-base`).expect(200)).text).not.toContain('<lyric')

    // Saving without scoreBase keeps the score; new lyrics are applied to it.
    await api('put', `/entries/${song.id}`).send({ title: 'Chào mẹ', categoryId: cats.song, data: { ...data, lyrics: { verses: ['La la'], slurMode: 'auto' } } }).expect(200)
    const next = await page((await page('/nhac/chao-me')).match(/data-score="([^"]+)"/)![1]!.replace(/&amp;/g, '&'))
    expect(next.match(/<text>/g)).toHaveLength(2)

    await api('put', `/entries/${song.id}`).send({ title: 'Chào mẹ', categoryId: cats.song, data, scoreBase: null }).expect(200)
    expect(await page('/nhac/chao-me')).not.toContain('data-score')
    await http().get('/nhac/chao-me/ban-nhac.musicxml').expect(404)
    await api('get', `/entries/${song.id}/score-base`).expect(204)

    const bad = await api('put', `/entries/${song.id}`).send({ title: 'Chào mẹ', categoryId: cats.song, data, scoreBase: '<score-timewise/>' }).expect(400)
    expect(bad.body.field).toBe('scoreBase')
  })

  it('keeps revisions and restores one', async () => {
    const [poem] = (await api('get', '/poem/entries?q=mua thu 2').expect(200)).body.items as { id: string }[]
    await api('put', `/entries/${poem!.id}`).send({ title: 'Tên mới', categoryId: cats.poem, body: '<p>Đã sửa</p>' }).expect(200)
    const revisions = (await api('get', `/entries/${poem!.id}/revisions`).expect(200)).body as { id: string; title: string }[]
    expect(revisions.map((r) => r.title)).toEqual(['Tên mới', 'Mùa thu'])
    const restored = (await api('post', `/entries/${poem!.id}/revisions/${revisions[1]!.id}/restore`).expect(200)).body
    expect(restored).toMatchObject({ title: 'Mùa thu', body: '<p>Khác</p>' })
  })

  it('hides a category, and moves entries out before deleting one', async () => {
    await api('patch', `/categories/${cats.poem}`).send({ title: 'Thơ tình', isVisible: false }).expect(200)
    await page('/tho/tho-tinh', 404)
    await api('patch', `/categories/${cats.poem}`).send({ title: 'Thơ tình', isVisible: true }).expect(200)

    const other = (await api('post', '/poem/categories').send({ title: 'Thơ dịch' }).expect(201)).body
    const refused = await api('delete', `/categories/${cats.poem}`).expect(409)
    expect(refused.body.count).toBe(2)
    await api('delete', `/categories/${cats.poem}?moveTo=${cats.article}`).expect(400)
    expect((await api('delete', `/categories/${cats.poem}?moveTo=${other.id}`).expect(200)).body).toEqual({ moved: 2 })
    expect(await page('/tho/tho-dich')).toContain('id="mua-thu"')
    cats.poem = other.id
  })

  it('previews the unsaved form without changing the site', async () => {
    const [poem] = (await api('get', '/poem/entries?q=mua-thu').expect(200)).body.items as { id: string }[]
    const payload = JSON.stringify({ kind: 'poem', id: poem!.id, entry: { title: 'Mùa thu', categoryId: cats.poem, body: '<p>Bản nháp chưa lưu</p>' } })
    const res = await http().post('/xem-truoc').set('Cookie', cookie).type('form').send({ payload }).expect(200)
    expect(res.text).toContain('Bản nháp chưa lưu')
    expect(res.text).toContain('noindex')
    expect(await page('/tho/tho-dich')).not.toContain('Bản nháp chưa lưu')
    const invalid = await http().post('/xem-truoc').set('Cookie', cookie).type('form').send({ payload: JSON.stringify({ kind: 'poem', entry: { title: '' } }) }).expect(400)
    expect(invalid.text).toContain('Chưa xem trước được')
  })

  it('counts entries in the overview and deletes an entry', async () => {
    const before = (await api('get', '/overview').expect(200)).body
    expect(before.counts.poem).toMatchObject({ published: 2, draft: 0, categories: 1 })
    expect(before.recent.length).toBeGreaterThan(0)
    const [song] = (await api('get', '/song/entries').expect(200)).body.items as { id: string }[]
    await api('delete', `/entries/${song!.id}`).expect(200)
    await api('get', `/entries/${song!.id}`).expect(404)
    await page('/nhac/chao-me', 404)
  })
})
