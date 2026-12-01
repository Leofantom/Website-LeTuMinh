import type { RouteRecordRaw } from 'vue-router'
import EditorView from './pages/EditorView.vue'
import PagesView from './pages/PagesView.vue'
import PublicPageView from './pages/PublicPageView.vue'

export const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/admin/pages' },
  { path: '/admin', redirect: '/admin/pages' },
  { path: '/admin/pages', component: PagesView },
  { path: '/admin/pages/:id', component: EditorView, props: true },
  { path: '/p/:slug', component: PublicPageView, props: true },
  // Unknown paths would otherwise render a blank screen.
  { path: '/:pathMatch(.*)*', redirect: '/admin/pages' },
]
