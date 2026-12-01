<script setup lang="ts">
import { scoreSeo, type SeoInput, type SeoResult } from '@mini-cms/contracts'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useCmsAdmin } from '../plugin'
import CmsIcon from './CmsIcon.vue'
import CmsRichTextEditor from './CmsRichTextEditor.vue'
import CmsSeoScorePanel from './CmsSeoScorePanel.vue'

const props = withDefaults(
  defineProps<{
    previewBaseUrl?: string
  }>(),
  { previewBaseUrl: 'https://example.com/' },
)

const { t } = useCmsAdmin()

const emptyForm = () => ({
  mainKeyword: '',
  secondaryKeyword: '',
  title: '',
  meta: '',
  url: '',
  contentHtml: '',
})

const form = ref(emptyForm())
const normalizedBase = computed(() => {
  const base = props.previewBaseUrl.trim() || 'https://example.com/'
  return base.endsWith('/') ? base : `${base}/`
})

const wordCount = computed(() => {
  const raw = form.value.contentHtml.replace(/<[^>]*>/g, ' ').trim()
  if (!raw) return 0
  return raw.split(/\s+/).filter(Boolean).length
})

const buildInput = (): SeoInput => ({
  mainKeyword: form.value.mainKeyword,
  secondaryKeyword: form.value.secondaryKeyword,
  title: form.value.title,
  meta: form.value.meta,
  url: form.value.url.startsWith('http') ? form.value.url : `${normalizedBase.value}${form.value.url.replace(/^\/+/, '')}`,
  contentHtml: form.value.contentHtml,
  pageH1: form.value.title,
})

const seoResult = ref<SeoResult>(scoreSeo(buildInput()))

const runCheck = () => {
  seoResult.value = scoreSeo(buildInput())
}

let timer: ReturnType<typeof setTimeout> | null = null
watch(
  form,
  () => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(runCheck, 300)
  },
  { deep: true },
)

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer)
})

const reset = () => {
  if (timer) clearTimeout(timer)
  form.value = emptyForm()
  runCheck()
}
</script>

<template>
  <section class="cms-seo-checker">
    <div class="cms-card-shell">
      <header class="cms-toolbar">
        <div>
          <h2 style="display: flex; align-items: center; gap: 8px">
            <CmsIcon name="search" :size="16" />
            <span>{{ t('seoSandboxTitle') }}</span>
          </h2>
          <p class="cms-muted" style="margin: 4px 0 0">{{ t('seoSandboxDesc') }}</p>
        </div>
        <span class="cms-toolbar__spacer" />
        <button type="button" class="cms-button cms-button--secondary" data-test="seo-reset" @click="reset">
          <CmsIcon name="refresh" :size="14" />
          <span>{{ t('seoResetForm') }}</span>
        </button>
      </header>
    </div>

    <div class="cms-seo-grid">
      <div class="cms-seo-main">
        <div class="cms-card-shell">
          <div class="cms-toolbar" style="border-bottom: 1px solid var(--cms-color-border); padding-bottom: 10px">
            <span style="display: inline-flex; align-items: center; gap: 8px; font-weight: 700; font-size: 12px; letter-spacing: 0.05em">
              <CmsIcon name="sliders" :size="15" />
              <span>{{ t('seoProperties') }}</span>
            </span>
            <span class="cms-toolbar__spacer" />
            <span class="cms-muted">{{ t('seoPropertiesHint') }}</span>
          </div>

          <div class="cms-grid-2">
            <div class="cms-field">
              <label class="cms-field__label">{{ t('seoMainKeyword') }}</label>
              <input
                v-model="form.mainKeyword"
                data-test="seo-main-keyword"
                type="text"
                class="cms-input"
                :placeholder="t('seoMainKeywordPlaceholder')"
              />
            </div>
            <div class="cms-field">
              <label class="cms-field__label">{{ t('seoSecondaryKeyword') }}</label>
              <input
                v-model="form.secondaryKeyword"
                data-test="seo-secondary-keyword"
                type="text"
                class="cms-input"
                :placeholder="t('seoSecondaryKeywordPlaceholder')"
              />
            </div>
          </div>

          <div class="cms-field">
            <div class="cms-field__header">
              <label class="cms-field__label">{{ t('seoArticleTitle') }}</label>
              <span class="cms-counter">{{ form.title.length }} {{ t('seoCharsUnit') }}</span>
            </div>
            <input
              v-model="form.title"
              data-test="seo-title"
              type="text"
              class="cms-input"
              :placeholder="t('seoArticleTitlePlaceholder')"
            />
          </div>

          <div class="cms-field">
            <div class="cms-field__header">
              <label class="cms-field__label">{{ t('seoMetaLabel') }}</label>
              <span class="cms-counter">{{ form.meta.length }} {{ t('seoCharsUnit') }}</span>
            </div>
            <textarea
              v-model="form.meta"
              data-test="seo-meta"
              rows="3"
              class="cms-input"
              :placeholder="t('seoMetaPlaceholder')"
            />
          </div>

          <div class="cms-field">
            <label class="cms-field__label">{{ t('seoUrlSlug') }}</label>
            <div class="cms-url-preview">
              <span class="cms-url-prefix">{{ normalizedBase }}</span>
              <input
                v-model="form.url"
                data-test="seo-url"
                type="text"
                class="cms-input cms-input--mono"
                :placeholder="t('seoUrlPlaceholder')"
              />
            </div>
            <span class="cms-hint cms-input--mono">
              {{ t('seoPreviewUrl') }}: {{ normalizedBase }}{{ form.url || t('seoUrlPlaceholder') }}
            </span>
          </div>
        </div>

        <div class="cms-card-shell">
          <div class="cms-toolbar" style="border-bottom: 1px solid var(--cms-color-border); padding-bottom: 10px">
            <span style="font-weight: 700; font-size: 12px; letter-spacing: 0.05em; text-transform: uppercase">
              {{ t('seoContentTitle') }}
            </span>
            <span class="cms-toolbar__spacer" />
            <span class="cms-badge">
              {{ t('seoWordCount') }}: <strong>{{ wordCount }}</strong>
            </span>
          </div>

          <CmsRichTextEditor v-model="form.contentHtml" />
        </div>
      </div>

      <div class="cms-seo-sticky">
        <CmsSeoScorePanel :result="seoResult" />
      </div>
    </div>
  </section>
</template>
