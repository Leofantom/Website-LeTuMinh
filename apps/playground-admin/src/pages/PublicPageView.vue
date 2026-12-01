<script setup lang="ts">
import { createCmsClient, pickText } from '@mini-cms/sdk'
import { CmsBlockRenderer, useCmsPage } from '@mini-cms/sdk/vue'
import { computed, ref, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import CardListBlock from '../blocks/CardListBlock.vue'
import FaqBlock from '../blocks/FaqBlock.vue'
import GenericBlock from '../blocks/GenericBlock.vue'
import HeroBlock from '../blocks/HeroBlock.vue'
import TestimonialsBlock from '../blocks/TestimonialsBlock.vue'

const props = defineProps<{ slug: string }>()
const route = useRoute()
const locale = ref<'vi' | 'en'>('vi')

/** This is how any website (frontend) reads CMS content. */
const cms = createCmsClient({ baseUrl: '/api/v1' })
const previewToken = computed(() => (typeof route.query.preview === 'string' ? route.query.preview : null))
const { data, error, loading } = useCmsPage(cms, () => props.slug, { previewToken })

const components = { hero_banner: HeroBlock, card_list: CardListBlock, faq_list: FaqBlock, testimonials: TestimonialsBlock }

watchEffect(() => {
  if (data.value) document.title = pickText(data.value.title, locale.value, 'vi')
})
</script>

<template>
  <article class="pg-public">
    <div class="pg-public__bar">
      <span v-if="previewToken" class="pg-preview-flag">CHẾ ĐỘ XEM TRƯỚC</span>
      <label>Ngôn ngữ <select v-model="locale"><option value="vi">VI</option><option value="en">EN</option></select></label>
    </div>
    <p v-if="loading">Đang tải…</p>
    <p v-else-if="error" class="pg-error">{{ error.message }}</p>
    <p v-else-if="!data">Trang không tồn tại hoặc chưa xuất bản.</p>
    <CmsBlockRenderer v-else :blocks="data.blocks" :components="components" :fallback="GenericBlock" :locale="locale" fallback-locale="vi" />
  </article>
</template>
