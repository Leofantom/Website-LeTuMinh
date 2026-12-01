import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '../routes'

const resolveAfterPush = async (path: string) => {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  return router.currentRoute.value.fullPath
}

describe('playground routes', () => {
  it('BUG-02: /admin (link of the seeded "Bắt đầu" button) → /admin/pages', async () => {
    expect(await resolveAfterPush('/admin')).toBe('/admin/pages')
  })

  it('BUG-02: unknown path → /admin/pages instead of a blank screen', async () => {
    expect(await resolveAfterPush('/khong-ton-tai/abc')).toBe('/admin/pages')
  })

  it('keeps existing routes and adds /admin/seo-checker', async () => {
    expect(await resolveAfterPush('/')).toBe('/admin/pages')
    expect(await resolveAfterPush('/admin/pages/abc')).toBe('/admin/pages/abc')
    expect(await resolveAfterPush('/admin/seo-checker')).toBe('/admin/seo-checker')
    expect(await resolveAfterPush('/p/trang-chu')).toBe('/p/trang-chu')
  })
})
