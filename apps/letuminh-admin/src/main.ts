import { createCmsAdmin, tinymceAdapter } from '@mini-cms/admin'
import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import './admin.css'
import App from './App.vue'
import EditorView from './pages/EditorView.vue'
import PagesView from './pages/PagesView.vue'
import SeoCheckerView from './pages/SeoCheckerView.vue'
import { apiFetch } from './session'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/admin/pages', component: PagesView, meta: { title: 'Quản lý trang' } },
    { path: '/admin/pages/:id', component: EditorView, props: true, meta: { title: 'Biên tập trang' } },
    { path: '/admin/seo-checker', component: SeoCheckerView, meta: { title: 'Kiểm tra SEO' } },
    { path: '/:pathMatch(.*)*', redirect: '/admin/pages' },
  ],
})

const cmsAdmin = createCmsAdmin({
  apiBaseUrl: '/api/v1',
  fetcher: apiFetch,
  richText: tinymceAdapter({ baseUrl: '/tinymce', licenseKey: 'gpl' }),
  uiLocale: 'vi',
})

createApp(App).use(router).use(cmsAdmin).mount('#app')
