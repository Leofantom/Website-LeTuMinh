import { defineConfig } from 'tsup'

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    'entries/testing': 'src/entries/testing.ts',
    'entries/storage-s3': 'src/entries/storage-s3.ts',
    'entries/storage-memory': 'src/entries/storage-memory.ts',
    'entries/cache-memory': 'src/entries/cache-memory.ts',
    'entries/cache-redis': 'src/entries/cache-redis.ts',
    'entries/image-sharp': 'src/entries/image-sharp.ts',
  },
  format: ['cjs'],
  dts: true,
  clean: true,
  tsconfig: 'tsconfig.build.json',
  external: [/^@nestjs\//, /^@aws-sdk\//, 'sharp', 'reflect-metadata', 'rxjs', '@mini-cms/contracts'],
})
