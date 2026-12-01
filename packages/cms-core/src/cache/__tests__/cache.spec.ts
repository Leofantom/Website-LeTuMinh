import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CmsCacheAdapter } from '../../adapters/cache'
import { resolveCmsOptions } from '../../config/options'
import { TEST_SECRET } from '../../__tests__/helpers'
import { CmsCacheService } from '../cms-cache.service'
import { MemoryCacheAdapter } from '../memory-cache.adapter'
import { NoopCacheAdapter } from '../noop-cache.adapter'
import { RedisCacheAdapter, type RedisLikeClient } from '../redis-cache.adapter'

const options = resolveCmsOptions({ preview: { secret: TEST_SECRET } })

afterEach(() => {
  vi.useRealTimers()
})

describe('MemoryCacheAdapter', () => {
  it('get/set/del', async () => {
    const c = new MemoryCacheAdapter()
    await c.set('a', { x: 1 }, 10)
    expect(await c.get('a')).toEqual({ x: 1 })
    await c.del(['a'])
    expect(await c.get('a')).toBeNull()
  })

  it('hết TTL → null', async () => {
    vi.useFakeTimers()
    const c = new MemoryCacheAdapter()
    await c.set('a', 1, 5)
    vi.advanceTimersByTime(5001)
    expect(await c.get('a')).toBeNull()
  })

  it('LRU: vượt maxEntries thì bỏ key ít dùng nhất', async () => {
    const c = new MemoryCacheAdapter({ maxEntries: 2 })
    await c.set('a', 1, 60)
    await c.set('b', 2, 60)
    await c.get('a')
    await c.set('c', 3, 60)
    expect(await c.get('b')).toBeNull()
    expect(await c.get('a')).toBe(1)
    expect(await c.get('c')).toBe(3)
  })

  it('trả bản sao, sửa kết quả không ảnh hưởng cache', async () => {
    const c = new MemoryCacheAdapter()
    await c.set('a', { list: [1] }, 60)
    const v = (await c.get<{ list: number[] }>('a'))!
    v.list.push(2)
    expect(await c.get('a')).toEqual({ list: [1] })
  })
})

describe('NoopCacheAdapter', () => {
  it('luôn miss', async () => {
    const c = new NoopCacheAdapter()
    await c.set('a', 1, 10)
    expect(await c.get('a')).toBeNull()
  })
})

describe('RedisCacheAdapter', () => {
  const client = (): RedisLikeClient & { store: Map<string, string> } => {
    const store = new Map<string, string>()
    return {
      store,
      get: vi.fn(async (k: string) => store.get(k) ?? null),
      set: vi.fn(async (k: string, v: string) => {
        store.set(k, v)
        return 'OK'
      }),
      del: vi.fn(async (...keys: string[]) => {
        keys.forEach((k) => store.delete(k))
        return keys.length
      }),
    }
  }

  it('serialize JSON, set EX ttl, del nhiều key', async () => {
    const r = client()
    const c = new RedisCacheAdapter(r)
    await c.set('k', { a: 1 }, 30)
    expect(r.set).toHaveBeenCalledWith('k', '{"a":1}', 'EX', 30)
    expect(await c.get('k')).toEqual({ a: 1 })
    await c.del(['k', 'k2'])
    expect(r.del).toHaveBeenCalledWith('k', 'k2')
  })

  it('JSON hỏng → null', async () => {
    const r = client()
    r.store.set('k', '{bad')
    expect(await new RedisCacheAdapter(r).get('k')).toBeNull()
  })

  it('del rỗng không gọi redis', async () => {
    const r = client()
    await new RedisCacheAdapter(r).del([])
    expect(r.del).not.toHaveBeenCalled()
  })
})

describe('CmsCacheService', () => {
  it('key dạng `${prefix}page:${slug}` (giống Musica cms:page:)', async () => {
    const adapter = new MemoryCacheAdapter()
    const svc = new CmsCacheService(adapter, options)
    await svc.setPage('trang-chu', { a: 1 })
    expect(await adapter.get('cms:page:trang-chu')).toEqual({ a: 1 })
    expect(await svc.getPage('trang-chu')).toEqual({ a: 1 })
    await svc.invalidatePages('trang-chu', 'old-slug')
    expect(await svc.getPage('trang-chu')).toBeNull()
  })

  it('PB-04: adapter lỗi → không throw, coi như miss', async () => {
    const broken: CmsCacheAdapter = {
      get: async () => {
        throw new Error('down')
      },
      set: async () => {
        throw new Error('down')
      },
      del: async () => {
        throw new Error('down')
      },
    }
    const svc = new CmsCacheService(broken, options)
    const warn = vi.spyOn(svc['logger'], 'warn').mockImplementation(() => undefined)
    await expect(svc.getPage('x')).resolves.toBeNull()
    await expect(svc.setPage('x', 1)).resolves.toBeUndefined()
    await expect(svc.invalidatePages('x')).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(3)
  })
})
