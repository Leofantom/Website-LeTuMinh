import { defineProject } from 'vitest/config'
import { workspaceAlias } from '../../vitest.alias'

export default defineProject({
  resolve: { alias: workspaceAlias },
  test: {
    name: 'core',
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    setupFiles: ['reflect-metadata'],
    // Booting a Nest app under coverage instrumentation with all projects in parallel can exceed 5s.
    testTimeout: 20000,
  },
})
