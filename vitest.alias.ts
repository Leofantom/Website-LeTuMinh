import { fileURLToPath } from 'node:url'

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url))

/** Trỏ các package nội bộ về source để test/dev không cần build trước. Thứ tự: cụ thể trước, chung sau. */
export const workspaceAlias = [
  { find: '@mini-cms/core/testing', replacement: r('./packages/cms-core/src/entries/testing.ts') },
  { find: '@mini-cms/core/storage/s3', replacement: r('./packages/cms-core/src/entries/storage-s3.ts') },
  { find: '@mini-cms/core/storage/memory', replacement: r('./packages/cms-core/src/entries/storage-memory.ts') },
  { find: '@mini-cms/core/cache/memory', replacement: r('./packages/cms-core/src/entries/cache-memory.ts') },
  { find: '@mini-cms/core/cache/redis', replacement: r('./packages/cms-core/src/entries/cache-redis.ts') },
  { find: '@mini-cms/core/image/sharp', replacement: r('./packages/cms-core/src/entries/image-sharp.ts') },
  { find: /^@mini-cms\/core$/, replacement: r('./packages/cms-core/src/index.ts') },
  { find: /^@mini-cms\/contracts$/, replacement: r('./packages/cms-contracts/src/index.ts') },
  { find: /^@mini-cms\/schema$/, replacement: r('./packages/cms-schema/src/index.ts') },
  { find: '@mini-cms/sdk/vue', replacement: r('./packages/cms-sdk/src/vue/index.ts') },
  { find: /^@mini-cms\/sdk$/, replacement: r('./packages/cms-sdk/src/index.ts') },
  { find: /^@mini-cms\/admin$/, replacement: r('./packages/cms-admin/src/index.ts') },
]
