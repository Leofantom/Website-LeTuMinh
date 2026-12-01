import { createCmsAdmin, tinymceAdapter } from '@mini-cms/admin'
import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import { routes } from './routes'
import TestimonialEditor from './TestimonialEditor.vue'
import './playground.css'

/** ⚠️ Playground only: a fixed demo actor sent via header. Real projects attach cookie/JWT in `fetcher`. */
const DEMO_ACTOR = '00000000-0000-4000-8000-000000000001'

const router = createRouter({ history: createWebHistory(), routes })

const cmsAdmin = createCmsAdmin({
  apiBaseUrl: '/api/v1',
  fetcher: (url, init) =>
    fetch(url, { ...init, headers: { ...(init?.headers as Record<string, string>), 'x-demo-actor': DEMO_ACTOR } }),
  richText: tinymceAdapter({ baseUrl: '/tinymce', licenseKey: 'gpl' }),
  editors: { testimonial: TestimonialEditor },
  uiLocale: 'vi',
})

createApp(App).use(router).use(cmsAdmin).mount('#app')
