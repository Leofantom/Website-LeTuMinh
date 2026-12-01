import type { CmsCacheAdapter } from '../adapters/cache'

/** Disables caching: always a miss, stores nothing. */
export class NoopCacheAdapter implements CmsCacheAdapter {
  async get<T>(_key: string): Promise<T | null> {
    return null
  }

  async set(_key: string, _value: unknown, _ttlSeconds: number): Promise<void> {}

  async del(_keys: string[]): Promise<void> {}
}
