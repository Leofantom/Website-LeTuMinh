import { MemoryCacheAdapter } from '@mini-cms/core/cache/memory'

/** Published CMS pages, kept in this process. */
export const siteCache = new MemoryCacheAdapter()
