import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineProject } from 'vitest/config'
import { workspaceAlias } from '../../vitest.alias'

export default defineProject({
  resolve: { alias: workspaceAlias },
  test: {
    name: 'letuminh-api',
    include: ['test/**/*.spec.ts'],
    setupFiles: ['reflect-metadata'],
    // A dedicated database: the test wipes it before seeding.
    env: {
      DATABASE_URL: 'postgresql://cms:cms@127.0.0.1:54329/letuminh_test',
      MEDIA_DIR: join(tmpdir(), 'letuminh-test-media'),
      STORAGE: 'disk',
      ADMIN_EMAIL: 'admin@example.test',
      ADMIN_PASSWORD: 'test-password-123',
      SESSION_SECRET: 'test-session-secret-0123456789-abcdef',
      CMS_PREVIEW_SECRET: 'test-preview-secret-0123456789-abcdef',
    },
    testTimeout: 30000,
    // Both e2e files share the test database.
    fileParallelism: false,
    hookTimeout: 60000,
  },
})
