import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { workspaceAlias } from '../../vitest.alias'
import { tinymceSelfHost } from '../playground-admin/vite-plugins/tinymce-self-host'

const api = process.env.API_URL ?? 'http://127.0.0.1:3100'

export default defineConfig(({ command }) => ({
  // The API serves the built admin under /admin; /assets belongs to the public site.
  base: command === 'build' ? '/admin/' : '/',
  plugins: [vue(), tinymceSelfHost()],
  resolve: { alias: workspaceAlias },
  server: { port: 5176, strictPort: true, proxy: { '/api': api, '/media': api, '/uploads': api, '/assets': api } },
}))
