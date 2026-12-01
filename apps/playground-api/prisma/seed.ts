import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { BlocksService, ContentsService, PagesService } from '@mini-cms/core'
import { AppModule } from '../src/app.module'

/** Seeds the published demo page "trang-chu" through core services, so the data is always valid. */
const DEMO_ACTOR = { id: '00000000-0000-4000-8000-000000000001' }

const run = async () => {
  process.loadEnvFile?.('.env')
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] })
  const pages = app.get(PagesService)
  const blocks = app.get(BlocksService)
  const contents = app.get(ContentsService)

  const existing = await pages.list({ search: 'trang-chu' })
  if (existing.items.some((p) => p.slug === 'trang-chu')) {
    console.log('Đã có trang "trang-chu", bỏ qua seed.')
    await app.close()
    return
  }

  const page = await pages.create(
    { title: { vi: 'Trang chủ', en: 'Home' }, slug: 'trang-chu', metaDescription: { vi: 'Trang demo Mini CMS', en: 'Mini CMS demo page' } },
    DEMO_ACTOR,
  )

  const hero = await blocks.create(page.id, { blockKey: 'hero', blockType: 'hero_banner', label: { vi: 'Banner đầu trang', en: 'Hero' } }, DEMO_ACTOR)
  await contents.create(hero.id, { contentType: 'hero_title', content: { line1: { vi: 'Xây website', en: 'Build websites' }, highlight: { vi: 'nhanh hơn', en: 'faster' }, line2: { vi: 'với Mini CMS', en: 'with Mini CMS' } } }, DEMO_ACTOR)
  await contents.create(hero.id, { contentType: 'rich_text', content: { html: { vi: '<p>Quản lý nội dung theo <strong>Page → Block → Content</strong>.</p>', en: '<p>Manage content as <strong>Page → Block → Content</strong>.</p>' } } }, DEMO_ACTOR)
  await contents.create(hero.id, { contentType: 'cta_button', content: { label: { vi: 'Bắt đầu', en: 'Get started' }, href: '/admin' } }, DEMO_ACTOR)

  const steps = await blocks.create(page.id, { blockKey: 'how-it-works', blockType: 'card_list', label: { vi: 'Cách hoạt động', en: 'How it works' } }, DEMO_ACTOR)
  await contents.create(steps.id, { contentType: 'heading', content: { text: { vi: 'Ba bước đơn giản', en: 'Three simple steps' } } }, DEMO_ACTOR)
  for (const [i, [vi, en, icon]] of [
    ['Cài package', 'Install packages', 'rocket'],
    ['Khai báo cấu hình', 'Configure', 'check'],
    ['Biên tập nội dung', 'Edit content', 'star'],
  ].entries()) {
    await contents.create(steps.id, { contentType: 'step_card', content: { title: { vi: `${i + 1}. ${vi}`, en: `${i + 1}. ${en}` }, description: { vi, en }, icon } }, DEMO_ACTOR)
  }

  const reviews = await blocks.create(page.id, { blockKey: 'reviews', blockType: 'testimonials', label: { vi: 'Cảm nhận', en: 'Testimonials' } }, DEMO_ACTOR)
  await contents.create(reviews.id, { contentType: 'testimonial', content: { quote: { vi: 'Dựng CMS cho dự án mới chỉ mất một buổi.', en: 'Set up a CMS for a new project in one afternoon.' }, author: 'Lan', rating: 5 } }, DEMO_ACTOR)

  const faq = await blocks.create(page.id, { blockKey: 'faq', blockType: 'faq_list', label: { vi: 'Câu hỏi thường gặp', en: 'FAQ' } }, DEMO_ACTOR)
  await contents.create(faq.id, { contentType: 'faq_item', content: { question: { vi: 'Có dùng được cho dự án khác không?', en: 'Can I reuse it?' }, answer: { vi: '<p>Có — chỉ cần cấu hình registry và adapter.</p>', en: '<p>Yes — just configure the registry and adapters.</p>' } } }, DEMO_ACTOR)

  await pages.transition(page.id, 'publish', DEMO_ACTOR)
  console.log(`Đã seed trang demo: /api/v1/cms/pages/${page.slug}`)
  await app.close()
}

run().catch((error) => {
  console.error(error)
  process.exit(1)
})
