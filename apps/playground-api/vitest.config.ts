import { defineProject } from 'vitest/config'
import { workspaceAlias } from '../../vitest.alias'

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://cms:cms@localhost:54329/cms_test'

export default defineProject({
  resolve: { alias: workspaceAlias },
  test: {
    name: 'playground-api',
    environment: 'node',
    include: ['test/**/*.e2e.spec.ts'],
    setupFiles: ['reflect-metadata'],
    globalSetup: ['test/global-setup.ts'],
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      TEST_DATABASE_URL,
      CMS_PREVIEW_SECRET: 'e2e-preview-secret-0123456789-abcdefgh',
      PLAYGROUND_MEDIA_BASE: '/playground',
    },
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 60000,
  },
})
