import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { workspaceAlias } from '../../vitest.alias'

const api = process.env.PLAYGROUND_API ?? 'http://localhost:3100'

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: workspaceAlias },
  server: {
    port: 5176,
    proxy: { '/api': api, '/playground': api },
  },
})
