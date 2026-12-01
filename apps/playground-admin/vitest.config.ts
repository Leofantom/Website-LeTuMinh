import vue from '@vitejs/plugin-vue'
import { defineProject } from 'vitest/config'
import { workspaceAlias } from '../../vitest.alias'

export default defineProject({
  plugins: [vue()],
  resolve: { alias: workspaceAlias },
  test: { name: 'playground-admin', environment: 'node', include: ['src/**/*.spec.ts', 'vite-plugins/**/*.spec.ts'] },
})
