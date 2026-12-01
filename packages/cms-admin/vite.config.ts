import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: { entry: { index: 'src/index.ts' }, formats: ['es'], cssFileName: 'style' },
    rollupOptions: { external: ['vue', 'tinymce', /^@mini-cms\//] },
    sourcemap: true,
  },
})
