import type { CmsCacheAdapter } from '../adapters/cache'

interface Entry {
  value: unknown
  expiresAt: number
}

/** In-process LRU cache. Fine for a single instance or dev/test; use Redis for multiple instances. */
export class MemoryCacheAdapter implements CmsCacheAdapter {
  private readonly store = new Map<string, Entry>()
  private readonly maxEntries: number

  constructor(options: { maxEntries?: number } = {}) {
    this.maxEntries = options.maxEntries ?? 500
  }

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key)
    if (!entry) return null
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key)
      return null
    }
    this.store.delete(key)
    this.store.set(key, entry)
    return structuredClone(entry.value) as T
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    this.store.delete(key)
    this.store.set(key, { value: structuredClone(value), expiresAt: Date.now() + ttlSeconds * 1000 })
    while (this.store.size > this.maxEntries) {
      const oldest = this.store.keys().next().value
      if (oldest === undefined) break
      this.store.delete(oldest)
    }
  }

  async del(keys: string[]): Promise<void> {
    for (const key of keys) this.store.delete(key)
  }

  clear(): void {
    this.store.clear()
  }
}
