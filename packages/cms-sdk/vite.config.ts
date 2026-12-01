import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: {
      entry: { index: 'src/index.ts', vue: 'src/vue/index.ts' },
      formats: ['es'],
    },
    rollupOptions: { external: ['vue', 'dompurify', /^@mini-cms\//] },
    sourcemap: true,
  },
})
