import { Inject, Injectable, Logger } from '@nestjs/common'
import type { CmsCacheAdapter } from '../adapters/cache'
import type { ResolvedCmsOptions } from '../config/options'
import { CMS_CACHE, CMS_OPTIONS } from '../tokens'

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** Cache errors never fail a request: log a warning and treat as a miss (same as Musica). */
@Injectable()
export class CmsCacheService {
  private readonly logger = new Logger('MiniCmsCache')

  constructor(
    @Inject(CMS_CACHE) private readonly adapter: CmsCacheAdapter,
    @Inject(CMS_OPTIONS) private readonly options: ResolvedCmsOptions,
  ) {}

  private pageKey(slug: string) {
    return `${this.options.cache.keyPrefix}page:${slug}`
  }

  async getPage<T>(slug: string): Promise<T | null> {
    try {
      return await this.adapter.get<T>(this.pageKey(slug))
    } catch (error) {
      this.logger.warn(`CMS_CACHE_GET_FAILED slug=${slug} error=${reason(error)}`)
      return null
    }
  }

  async setPage(slug: string, value: unknown): Promise<void> {
    try {
      await this.adapter.set(this.pageKey(slug), value, this.options.cache.ttlSeconds)
    } catch (error) {
      this.logger.warn(`CMS_CACHE_SET_FAILED slug=${slug} error=${reason(error)}`)
    }
  }

  async invalidatePages(...slugs: string[]): Promise<void> {
    const keys = [...new Set(slugs.filter(Boolean))].map((s) => this.pageKey(s))
    if (keys.length === 0) return
    try {
      await this.adapter.del(keys)
    } catch (error) {
      this.logger.warn(`CMS_CACHE_DEL_FAILED slugs=${slugs.join(',')} error=${reason(error)}`)
    }
  }
}
