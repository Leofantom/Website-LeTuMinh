import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/playground-api', 'apps/playground-admin', 'apps/letuminh-api'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'text'],
      include: ['packages/*/src/**/*.{ts,vue}'],
      exclude: ['**/__tests__/**', '**/*.spec.ts', '**/index.ts', '**/entries/**', '**/types/**', '**/*.d.ts'],
    },
  },
})
