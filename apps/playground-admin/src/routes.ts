import type { RouteRecordRaw } from 'vue-router'
import EditorView from './pages/EditorView.vue'
import PagesView from './pages/PagesView.vue'
import PublicPageView from './pages/PublicPageView.vue'
import SeoCheckerView from './pages/SeoCheckerView.vue'

export const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/admin/pages' },
  { path: '/admin', redirect: '/admin/pages' },
  { path: '/admin/pages', component: PagesView, meta: { title: 'Quản lý trang' } },
  { path: '/admin/pages/:id', component: EditorView, props: true, meta: { title: 'Biên tập trang' } },
  { path: '/admin/seo-checker', component: SeoCheckerView, meta: { title: 'Kiểm tra SEO' } },
  { path: '/p/:slug', component: PublicPageView, props: true, meta: { public: true, title: 'Xem trang' } },
  // Unknown paths would otherwise render a blank screen.
  { path: '/:pathMatch(.*)*', redirect: '/admin/pages' },
]
