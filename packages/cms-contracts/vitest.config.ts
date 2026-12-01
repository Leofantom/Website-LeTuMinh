import { defineProject } from 'vitest/config'
import { workspaceAlias } from '../../vitest.alias'

export default defineProject({
  resolve: { alias: workspaceAlias },
  test: { name: 'contracts', environment: 'node', include: ['src/**/*.spec.ts'] },
})
