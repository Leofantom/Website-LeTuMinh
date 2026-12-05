import { createCmsAdmin, tinymceAdapter } from '@mini-cms/admin'
import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import './admin.css'
import App from './App.vue'
import { kindFromPath } from './library/api'
import { prepareTinymce } from './library/editors'
import CategoriesView from './pages/CategoriesView.vue'
import DashboardView from './pages/DashboardView.vue'
import EntryEditorView from './pages/EntryEditorView.vue'
import HomePageView from './pages/HomePageView.vue'
import LibraryListView from './pages/LibraryListView.vue'
import { apiFetch } from './session'
import { confirmAction } from './ui'

const section = '/admin/:section(tho|bai-viet|nhac)'
const kindOf = (section: unknown) => kindFromPath(String(section))!

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/admin', component: DashboardView, meta: { title: 'Tổng quan' } },
    { path: '/admin/trang-chu', component: HomePageView, meta: { title: 'Trang chủ' } },
    { path: '/admin/chuyen-muc', component: CategoriesView, meta: { title: 'Chuyên mục' } },
    { path: section, component: LibraryListView, props: (r) => ({ kind: kindOf(r.params.section) }), meta: { title: 'Danh sách' } },
    { path: `${section}/:id`, component: EntryEditorView, props: (r) => ({ kind: kindOf(r.params.section), id: String(r.params.id) }), meta: { title: 'Biên tập' } },
    // Old links.
    { path: '/admin/pages/:rest(.*)*', redirect: '/admin/trang-chu' },
    { path: '/:pathMatch(.*)*', redirect: '/admin' },
  ],
})

const cmsAdmin = createCmsAdmin({
  apiBaseUrl: '/api/v1',
  fetcher: apiFetch,
  richText: tinymceAdapter({ baseUrl: '/tinymce', licenseKey: 'gpl', extraConfig: { language: 'vi', content_css: '/assets/editor.css', body_class: 'prose' } }),
  uiLocale: 'vi',
  seo: false,
  confirm: (message, options) => confirmAction(message, options),
})

createApp(App).use(router).use(cmsAdmin).mount('#app')
// TinyMCE with its Vietnamese labels, ready before the first editor opens.
void prepareTinymce().catch(() => undefined)
