import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import type { INestApplication } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { runSeed } from '../seed/run-seed'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/configure-app'
import { PrismaService } from '../src/prisma'

let app: INestApplication
let cookie = ''
const http = () => request(app.getHttpServer())
const admin = (method: 'get' | 'post' | 'patch', path: string) => http()[method](`/api/v1/admin/cms${path}`).set('Cookie', cookie)
const html = async () => (await http().get('/').expect(200)).text

beforeAll(async () => {
  execSync('npx prisma migrate deploy', { cwd: fileURLToPath(new URL('..', import.meta.url)), stdio: 'pipe' })
  app = configureApp(await NestFactory.create(AppModule, { logger: false }))
  await app.init()
  await app.get(PrismaService).cmsPage.deleteMany()
  await runSeed(app)
})
afterAll(() => app?.close())

interface Content { id: string; contentType: string; content: Record<string, unknown> }
interface Block { id: string; blockType: string; contents: Content[] }
const detail = async (): Promise<{ id: string; blocks: Block[] }> => {
  const list = await admin('get', '/pages').expect(200)
  return (await admin('get', `/pages/${list.body.data.items[0].id}`).expect(200)).body.data
}

describe('website Lê Tự Minh', () => {
  it('rejects unauthenticated and wrong-password access', async () => {
    await http().get('/api/v1/admin/cms/pages').expect(401)
    await http().get('/api/v1/admin/cms/pages').set('Cookie', 'ltm_session=abc').expect(401)
    await http().post('/api/auth/login').send({ email: 'admin@example.test', password: 'wrong' }).expect(401)
    await http().post('/api/auth/login').expect(401)
  })

  it('signs in with an HttpOnly cookie', async () => {
    const res = await http().post('/api/auth/login').send({ email: 'admin@example.test', password: 'test-password-123' }).expect(200)
    const set = String(res.headers['set-cookie'])
    expect(set).toMatch(/HttpOnly/i)
    cookie = set.split(';')[0]!
    await admin('get', '/pages').expect(200)
  })

  it('renders every section, and every image resolves', async () => {
    const page = await html()
    for (const id of ['top', 'chandung', 'cuocdoi', 'amnhac', 'thoca', 'trachnhiem', 'tintuc', 'luu']) expect(page).toContain(`id="${id}"`)
    const images = [...new Set([...page.matchAll(/src="(\/media\/[^"]+)"/g)].map((m) => m[1]!))]
    expect(images).toHaveLength(24)
    for (const url of images) await http().get(url).expect(200)
  })

  it('shows an edit immediately and escapes HTML', async () => {
    const hero = (await detail()).blocks.find((b) => b.blockType === 'home_hero')!.contents[0]!
    const content = { ...hero.content, caption: { vi: '<script>x</script> MỚI' } }
    await admin('patch', `/contents/${hero.id}`).send({ content }).expect(200)
    expect(await html()).toContain('&lt;script&gt;x&lt;/script&gt; MỚI')
    await admin('patch', `/contents/${hero.id}`).send({ content: { ...content, buttonHref: 'javascript:alert(1)' } }).expect(400)
  })

  it('survives any section being hidden', async () => {
    for (const block of (await detail()).blocks) {
      await admin('patch', `/blocks/${block.id}`).send({ isVisible: false }).expect(200)
      await html()
    }
    for (const block of (await detail()).blocks) await admin('patch', `/blocks/${block.id}`).send({ isVisible: true }).expect(200)
  })

  it('serves an unpublished page only through a preview token', async () => {
    const { id } = await detail()
    await admin('post', `/pages/${id}/unpublish`).expect(200)
    expect((await http().get('/').expect(200)).text).toContain('Trang đang được cập nhật')
    const { token } = (await admin('post', `/pages/${id}/preview-token`).expect(200)).body.data
    const res = await http().get('/').query({ preview: token }).expect(200)
    expect(res.text).toContain('cms-preview')
    await http().get('/').query({ preview: 'bad' }).expect(401)
    await admin('post', `/pages/${id}/publish`).expect(200)
  })

  it('accepts only signed uploads', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
    const { uploadUrl, objectKey } = (await admin('post', '/media/presign').send({ fileName: 'a.png', contentType: 'image/png', preset: 'content' }).expect(200)).body.data
    const put = (url: string) => http().put(url).set('Content-Type', 'image/png').send(png)
    await put(uploadUrl.replace(/signature=./, 'signature=z')).expect(403)
    await put(uploadUrl).expect(204)
    const done = (await admin('post', '/media/confirm').send({ objectKey, preset: 'content' }).expect(200)).body.data
    expect(done.objectKey).toMatch(/\.webp$/)
    await http().get(`/media/${done.objectKey}`).expect(200)
  })

  it('does not overwrite existing content when seeding again', async () => {
    expect(await runSeed(app)).toBe(false)
  })
})
