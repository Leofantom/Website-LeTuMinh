import type { CmsCacheAdapter } from '../adapters/cache'

/** Minimal interface compatible with `ioredis` and `node-redis` (legacy mode). Core does not import ioredis. */
export interface RedisLikeClient {
  get(key: string): Promise<string | null>
  set(key: string, value: string, mode: 'EX', ttlSeconds: number): Promise<unknown>
  del(...keys: string[]): Promise<unknown>
}

export class RedisCacheAdapter implements CmsCacheAdapter {
  constructor(private readonly client: RedisLikeClient) {}

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key)
    if (!raw) return null
    try {
      return JSON.parse(raw) as T
    } catch {
      return null
    }
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds)
  }

  async del(keys: string[]): Promise<void> {
    if (keys.length === 0) return
    await this.client.del(...keys)
  }
}
