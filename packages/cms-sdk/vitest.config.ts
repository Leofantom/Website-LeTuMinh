import vue from '@vitejs/plugin-vue'
import { defineProject } from 'vitest/config'
import { workspaceAlias } from '../../vitest.alias'

export default defineProject({
  plugins: [vue()],
  resolve: { alias: workspaceAlias },
  test: { name: 'sdk', environment: 'jsdom', include: ['src/**/*.spec.ts'] },
})
