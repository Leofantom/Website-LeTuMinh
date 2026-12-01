import { defineProject } from 'vitest/config'
import { workspaceAlias } from '../../vitest.alias'

export default defineProject({
  resolve: { alias: workspaceAlias },
  test: { name: 'schema', environment: 'node', include: ['src/**/*.spec.ts'] },
})
