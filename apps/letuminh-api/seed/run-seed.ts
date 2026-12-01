import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { BlocksService, CMS_STORAGE, ContentsService, PagesService, type CmsStorageAdapter } from '@mini-cms/core'
import type { INestApplicationContext } from '@nestjs/common'
import { ADMIN_ACTOR } from '../src/auth/session'
import { APP_DIR } from '../src/env'
import { BLOCKS, PAGE } from './content'

/** Publishes the original home page. Never touches an existing page; a failed run is rolled back. */
export const runSeed = async (app: INestApplicationContext): Promise<boolean> => {
  const pages = app.get(PagesService)
  const blocks = app.get(BlocksService)
  const contents = app.get(ContentsService)
  const storage = app.get<CmsStorageAdapter>(CMS_STORAGE)

  const existing = (await pages.list({ search: PAGE.slug })).items.find((p) => p.slug === PAGE.slug)
  if (existing) {
    console.log(`Trang "${PAGE.slug}" đã có, giữ nguyên nội dung hiện tại.`)
    return false
  }
  const dir = resolve(APP_DIR, 'seed/images')
  for (const file of readdirSync(dir)) {
    await storage.putObject({ key: `cms/content/seed-${file}`, body: readFileSync(resolve(dir, file)), contentType: 'image/jpeg' })
  }
  const page = await pages.create(PAGE, ADMIN_ACTOR)
  try {
    for (const b of BLOCKS) {
      const block = await blocks.create(page.id, { blockKey: b.key, blockType: b.type, label: { vi: b.label } }, ADMIN_ACTOR)
      for (const [contentType, content] of b.contents) await contents.create(block.id, { contentType, content }, ADMIN_ACTOR)
    }
    await pages.transition(page.id, 'publish', ADMIN_ACTOR)
  } catch (error) {
    await pages.remove(page.id, ADMIN_ACTOR)
    throw error
  }
  return true
}
