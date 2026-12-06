import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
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

const binary = (res: request.Response, cb: (err: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = []
  res.on('data', (c: Buffer) => chunks.push(c))
  res.on('end', () => cb(null, Buffer.concat(chunks)))
}

const upload = async (file: Buffer, parts: number) => {
  const id = `test-${Date.now()}`
  const size = Math.ceil(file.length / parts)
  let last: request.Response | undefined
  for (let part = 0; part < parts; part++) {
    last = await http()
      .post(`/api/backup/restore?id=${id}&part=${part}&parts=${parts}`)
      .set('Cookie', cookie)
      .set('Content-Type', 'application/octet-stream')
      .send(file.subarray(part * size, (part + 1) * size))
  }
  return last!
}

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

describe('backup', () => {
  it('reports health', async () => {
    expect((await http().get('/api/health').expect(200)).body).toEqual({ status: 'ok', database: 'connected' })
  })

  it('requires a session', async () => {
    await http().get('/api/backup').expect(401)
    await http().post('/api/backup/restore?id=abcdefgh&part=0&parts=1').send('x').expect(401)
  })

  it('restores the content of a backup, sent in parts', async () => {
    const cat = (await http().post('/api/library/poem/categories').set('Cookie', cookie).send({ title: 'Sao lưu' }).expect(201)).body
    const poem = (await http().post('/api/library/poem/entries').set('Cookie', cookie).send({ title: 'Bài còn lại', categoryId: cat.id, body: '<p>a</p>' }).expect(201)).body
    await http().post(`/api/library/entries/${poem.id}/publish`).set('Cookie', cookie).expect(200)

    const file = (await http().get('/api/backup').set('Cookie', cookie).buffer(true).parse(binary).expect(200)).body as Buffer
    expect(file.subarray(0, 2)).toEqual(Buffer.from([0x1f, 0x8b]))

    await http().delete(`/api/library/entries/${poem.id}`).set('Cookie', cookie).expect(200)
    expect((await http().get('/tho').expect(200)).text).not.toContain('Bài còn lại')

    const res = await upload(file, 3)
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ done: true })
    expect(res.body.rows).toBeGreaterThan(2)
    expect((await http().get('/tho').expect(200)).text).toContain('Bài còn lại')
  })

  it('rejects files that are not a backup', async () => {
    const res = await upload(gzipSync('{"format":"other"}\n'), 1)
    expect(res.status).toBe(400)
    expect(res.body.message).toContain('không phải bản sao lưu')
    expect((await upload(Buffer.from('not gzip'), 1)).status).toBe(400)
    await http().post('/api/backup/restore?id=../../x&part=0&parts=1').set('Cookie', cookie).send('x').expect(400)
  })
})
