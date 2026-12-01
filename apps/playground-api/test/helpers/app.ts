import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../../src/app.module'
import { configureApp } from '../../src/configure-app'
import { PrismaService } from '../../src/prisma.service'

export const ACTOR = '33333333-3333-4333-8333-333333333333'

export interface TestApp {
  app: INestApplication
  prisma: PrismaService
  http: ReturnType<typeof request>
  /** Request admin kèm header actor demo (mặc định đủ quyền). */
  as: (perms?: string) => { get: (url: string) => request.Test; post: (url: string) => request.Test; patch: (url: string) => request.Test; put: (url: string) => request.Test; delete: (url: string) => request.Test }
  reset: () => Promise<void>
  close: () => Promise<void>
}

export const createTestApp = async (): Promise<TestApp> => {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile()
  const app = moduleRef.createNestApplication({ logger: false })
  configureApp(app)
  await app.init()
  const prisma = app.get(PrismaService)
  const http = request(app.getHttpServer())
  const as = (perms = 'read,manage,publish') => {
    const h = (t: request.Test) => t.set('x-demo-actor', ACTOR).set('x-demo-perms', perms)
    return {
      get: (url: string) => h(http.get(url)),
      post: (url: string) => h(http.post(url)),
      patch: (url: string) => h(http.patch(url)),
      put: (url: string) => h(http.put(url)),
      delete: (url: string) => h(http.delete(url)),
    }
  }
  return {
    app,
    prisma,
    http,
    as,
    reset: async () => {
      await prisma.$executeRawUnsafe('TRUNCATE TABLE cms_audit_logs, cms_contents, cms_blocks, cms_pages RESTART IDENTITY CASCADE')
    },
    close: () => app.close(),
  }
}
