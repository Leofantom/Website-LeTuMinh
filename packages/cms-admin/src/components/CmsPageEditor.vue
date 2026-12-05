<script setup lang="ts">
import {
  extractPageSeoInput,
  pickText,
  scoreSeo,
  type CmsBlockDto,
  type CmsContentDto,
  type CmsPageDto,
  type CmsRegistryDto,
} from '@mini-cms/contracts'
import { computed, onMounted, ref } from 'vue'
import type { PageTransition } from '../api/cms-admin-api'
import { useSortable } from '../composables/useSortable'
import { useCmsAdmin } from '../plugin'
import CmsAuditLogPanel from './CmsAuditLogPanel.vue'
import CmsBlockDialog from './CmsBlockDialog.vue'
import CmsContentList from './CmsContentList.vue'
import CmsErrorBox from './CmsErrorBox.vue'
import CmsIcon from './CmsIcon.vue'
import CmsImageField from './CmsImageField.vue'
import CmsLocalizedInput from './CmsLocalizedInput.vue'
import CmsOrderBar from './CmsOrderBar.vue'
import CmsSeoScorePanel from './CmsSeoScorePanel.vue'

const props = defineProps<{ pageId: string }>()
const emit = defineEmits<{
  preview: [info: { slug: string; token: string; previewPath: string }]
  back: []
}>()
const { api, t, uiLocale, confirm, loadRegistry, seo: seoEnabled } = useCmsAdmin()

const page = ref<CmsPageDto | null>(null)
const registry = ref<CmsRegistryDto | null>(null)
const error = ref<unknown>(null)
const busy = ref(false)
const activeTab = ref<'blocks' | 'seo' | 'history'>('blocks')
const expandedBlocks = ref<Record<string, boolean>>({})
const info = ref({ title: {} as Record<string, string>, slug: '', metaDescription: {} as Record<string, string>, ogImageKey: undefined as string | undefined })
const blockDialog = ref<{ block: CmsBlockDto | null } | null>(null)
const savedNotice = ref(false)

const seoLocale = ref(uiLocale)
const seoMainKeyword = ref('')
const seoSecondaryKeyword = ref('')
const seoBaseUrl = ref('')

const locales = computed(() => registry.value?.locales ?? ['vi'])
const isFixed = computed(() => registry.value?.pageMode === 'fixed')
const ogPreset = computed(() => (registry.value?.mediaPresets.og ? 'og' : (Object.keys(registry.value?.mediaPresets ?? {})[0] ?? 'og')))
const blockTypeLabel = (type: string) => {
  const def = registry.value?.blockTypes.find((b) => b.type === type)
  return def ? pickText(def.label, uiLocale) : type
}

const syncInfo = (p: CmsPageDto) => {
  info.value = {
    title: { ...p.title },
    slug: p.slug,
    metaDescription: { ...(p.metaDescription ?? {}) },
    ogImageKey: p.ogImageKey ?? undefined,
  }
}

const run = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
  busy.value = true
  error.value = null
  try {
    return await fn()
  } catch (e) {
    error.value = e
    return undefined
  } finally {
    busy.value = false
  }
}

const load = async () => {
  await run(async () => {
    const [p, r] = await Promise.all([api.getPage(props.pageId), loadRegistry()])
    page.value = p
    registry.value = r
    if (!r.locales.includes(seoLocale.value)) {
      seoLocale.value = r.defaultLocale ?? r.locales[0] ?? 'vi'
    }
    syncInfo(p)
  })
}
onMounted(load)

const pageSeoInput = computed(() => {
  if (!page.value) {
    return { mainKeyword: seoMainKeyword.value, title: '', meta: '', url: '', contentHtml: '' }
  }
  return extractPageSeoInput(page.value, {
    locale: seoLocale.value,
    fallbackLocale: registry.value?.defaultLocale,
    mainKeyword: seoMainKeyword.value,
    secondaryKeyword: seoSecondaryKeyword.value,
    baseUrl: seoBaseUrl.value || undefined,
  })
})

const pageSeoResult = computed(() => scoreSeo(pageSeoInput.value))

const toggleExpand = (blockId: string) => {
  expandedBlocks.value = { ...expandedBlocks.value, [blockId]: !expandedBlocks.value[blockId] }
}

const saveInfo = async () => {
  const p = page.value
  if (!p) return
  const updated = await run(() =>
    api.updatePage(p.id, {
      title: info.value.title,
      ...(isFixed.value ? {} : { slug: info.value.slug }),
      metaDescription: Object.values(info.value.metaDescription).some((v) => v.trim()) ? info.value.metaDescription : null,
      ogImageKey: info.value.ogImageKey ?? null,
    }),
  )
  if (updated) {
    page.value = updated
    syncInfo(updated)
    savedNotice.value = true
    setTimeout(() => (savedNotice.value = false), 2000)
  }
}

const TRANSITION_CONFIRM: Record<PageTransition, { message: string; confirmLabel: string; danger?: boolean }> = {
  publish: { message: 'Xuất bản trang này? Người xem website sẽ thấy nội dung hiện tại ngay.', confirmLabel: 'Xuất bản' },
  unpublish: { message: 'Gỡ trang này khỏi website? Người xem sẽ không truy cập được cho đến khi xuất bản lại.', confirmLabel: 'Gỡ khỏi website', danger: true },
  archive: { message: 'Lưu trữ trang này? Trang sẽ bị gỡ khỏi website.', confirmLabel: 'Lưu trữ', danger: true },
}

const transition = async (action: PageTransition) => {
  const p = page.value
  if (!p) return
  const ask = TRANSITION_CONFIRM[action]
  if (ask && !(await confirm(ask.message, { title: pickText(p.title, uiLocale), confirmLabel: ask.confirmLabel, danger: ask.danger }))) return
  const updated = await run(() => api.transitionPage(p.id, action))
  if (updated) page.value = updated
}

const preview = async () => {
  const p = page.value
  if (!p) return
  const token = await run(() => api.previewToken(p.id))
  if (token) emit('preview', { slug: p.slug, token: token.token, previewPath: token.previewPath })
}

const replaceBlock = (block: CmsBlockDto) => {
  if (!page.value) return
  const exists = page.value.blocks.some((b) => b.id === block.id)
  page.value = {
    ...page.value,
    blocks: exists
      ? page.value.blocks.map((b) => (b.id === block.id ? { ...block, contents: block.contents.length ? block.contents : b.contents } : b))
      : [...page.value.blocks, block],
  }
}

const sortable = useSortable(() => page.value?.blocks ?? [], (b) => b.id)
const saveBlockOrder = async () => {
  const p = page.value
  if (!p) return
  const blocks = sortable.items.value
  const ok = await run(() => api.reorderBlocks(p.id, blocks.map((b) => b.id)))
  if (ok !== undefined && page.value) {
    page.value = { ...page.value, blocks }
    sortable.reset()
  }
}

const toggle = async (block: CmsBlockDto, field: 'isVisible' | 'isFeatured') => {
  const name = `“${pickText(block.label, uiLocale)}”`
  const ask =
    field === 'isVisible'
      ? block.isVisible
        ? { message: `Ẩn mục ${name} khỏi website?`, confirmLabel: 'Ẩn mục', danger: true }
        : { message: `Hiện lại mục ${name} trên website?`, confirmLabel: 'Hiện mục' }
      : block.isFeatured
        ? { message: `Bỏ đánh dấu nổi bật cho mục ${name}?`, confirmLabel: 'Bỏ nổi bật' }
        : { message: `Đánh dấu mục ${name} là nổi bật?`, confirmLabel: 'Đánh dấu' }
  if (!(await confirm(ask.message, ask))) return
  const updated = await run(() => api.updateBlock(block.id, { [field]: !block[field] }))
  if (updated) replaceBlock(updated)
}

const removeBlock = async (block: CmsBlockDto) => {
  if (!page.value || !(await confirm(t('confirmDelete'), { confirmLabel: t('delete'), danger: true }))) return
  const ok = await run(() => api.deleteBlock(block.id))
  if (ok && page.value) page.value = { ...page.value, blocks: page.value.blocks.filter((b) => b.id !== block.id) }
}

// Not replaceBlock: it keeps the old contents when given an empty list, which would hide deleting the last item.
const setContents = (block: CmsBlockDto, contents: CmsContentDto[]) => {
  if (page.value) page.value = { ...page.value, blocks: page.value.blocks.map((b) => (b.id === block.id ? { ...b, contents } : b)) }
}
const onBlockSaved = (block: CmsBlockDto) => {
  replaceBlock(block)
  blockDialog.value = null
}
</script>

<template>
  <section v-if="page" class="cms-page-editor">
    <div class="cms-card-shell">
      <header class="cms-toolbar">
        <button type="button" class="cms-button cms-button--ghost" data-action="back" @click="emit('back')">
          <CmsIcon name="arrow-left" :size="14" />
          <span>{{ t('back') }}</span>
        </button>
        <h2>{{ t('pageStructure') }}: {{ pickText(page.title, uiLocale) }}</h2>
        <span :class="['cms-status', `cms-status--${page.status}`]">{{ t(`status_${page.status}`) }}</span>

        <div class="cms-section-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            data-action="tab-blocks"
            :aria-selected="activeTab === 'blocks'"
            :class="['cms-section-tab', { 'cms-section-tab--active': activeTab === 'blocks' }]"
            @click="activeTab = 'blocks'"
          >
            {{ t('blocks') }}
          </button>
          <button
            v-if="seoEnabled"
            type="button"
            role="tab"
            data-action="tab-seo"
            :aria-selected="activeTab === 'seo'"
            :class="['cms-section-tab', { 'cms-section-tab--active': activeTab === 'seo' }]"
            @click="activeTab = 'seo'"
          >
            <CmsIcon name="search" :size="13" />
            <span>{{ t('seoCheckTab') }}</span>
          </button>
          <button
            type="button"
            role="tab"
            data-action="history"
            :aria-selected="activeTab === 'history'"
            :class="['cms-section-tab', { 'cms-section-tab--active': activeTab === 'history' }]"
            @click="activeTab = 'history'"
          >
            <CmsIcon name="history" :size="13" />
            <span>{{ t('history') }}</span>
          </button>
        </div>

        <span class="cms-toolbar__spacer" />

        <button type="button" class="cms-button cms-button--secondary" data-action="preview" :disabled="busy" @click="preview">
          <CmsIcon name="eye" :size="14" />
          <span>{{ t('preview') }}</span>
        </button>
        <button v-if="page.status !== 'published'" type="button" class="cms-button cms-button--primary" data-action="publish" :disabled="busy" @click="transition('publish')">
          <CmsIcon name="check" :size="14" />
          <span>{{ t('publish') }}</span>
        </button>
        <button v-else type="button" class="cms-button cms-button--secondary" data-action="unpublish" :disabled="busy" @click="transition('unpublish')">
          {{ t('unpublish') }}
        </button>
        <button v-if="page.status !== 'archived'" type="button" class="cms-button cms-button--ghost" data-action="archive" :disabled="busy" @click="transition('archive')">
          <CmsIcon name="archive" :size="14" />
          <span>{{ t('archive') }}</span>
        </button>
      </header>

      <CmsErrorBox :error="error" />

      <template v-if="activeTab === 'blocks'">
        <details class="cms-card">
          <summary>{{ t(seoEnabled ? 'pageInfo' : 'pageInfoBasic') }}</summary>
          <form class="cms-form" @submit.prevent="saveInfo">
            <div class="cms-grid-2">
              <div class="cms-field">
                <label class="cms-field__label">{{ t('title') }}<span class="cms-required">*</span></label>
                <CmsLocalizedInput v-model="info.title" :locales="locales" :max-length="450" required />
              </div>
              <div class="cms-field">
                <label class="cms-field__label">{{ t('slug') }}</label>
                <input v-model="info.slug" class="cms-input cms-input--mono" name="slug" :disabled="isFixed" pattern="[a-z0-9]+(-[a-z0-9]+)*" />
              </div>
            </div>
            <div class="cms-grid-2">
              <div class="cms-field">
                <label class="cms-field__label">{{ t('metaDescription') }}</label>
                <CmsLocalizedInput v-model="info.metaDescription" :locales="locales" :max-length="650" multiline />
              </div>
              <div class="cms-field">
                <label class="cms-field__label">{{ t('ogImage') }}</label>
                <CmsImageField v-model="info.ogImageKey" :preset="ogPreset" />
              </div>
            </div>
            <footer class="cms-form__actions">
              <span v-if="savedNotice" class="cms-muted">{{ t('saved') }} ✓</span>
              <button type="submit" class="cms-button cms-button--primary" :disabled="busy">{{ t('save') }}</button>
            </footer>
          </form>
        </details>

        <div class="cms-toolbar">
          <h3>{{ t('blocks') }} ({{ page.blocks.length }})</h3>
          <span class="cms-toolbar__spacer" />
          <button type="button" class="cms-button cms-button--primary" data-action="add-block" @click="blockDialog = { block: null }">
            <CmsIcon name="plus" :size="14" />
            <span>{{ t('addBlock') }}</span>
          </button>
        </div>

        <div class="cms-table-wrap">
          <table class="cms-table">
            <thead>
              <tr>
                <th style="width: 96px">{{ t('sectionCol') }}</th>
                <th>{{ t('blockCol') }}</th>
                <th style="width: 170px">{{ t('status') }}</th>
                <th style="width: 220px; text-align: right">{{ t('editCol') }}</th>
              </tr>
            </thead>
            <tbody>
              <template v-for="(block, index) in sortable.items.value" :key="block.id">
                <tr :class="['cms-block-card', { 'cms-block-row--hidden': !block.isVisible }]" v-bind="sortable.rowProps(block)">
                  <td>
                    <div style="display: flex; align-items: center; gap: 6px">
                      <button
                        type="button"
                        class="cms-button cms-button--ghost cms-button--icon"
                        data-action="toggle-expand"
                        :title="expandedBlocks[block.id] ? t('collapseBlock') : t('expandBlock')"
                        :aria-expanded="Boolean(expandedBlocks[block.id])"
                        @click="toggleExpand(block.id)"
                      >
                        <CmsIcon :name="expandedBlocks[block.id] ? 'chevron-down' : 'chevron-right'" :size="14" />
                      </button>
                      <button v-bind="sortable.handleProps(block)" data-action="drag-block"><CmsIcon name="grip" :size="14" /></button>
                      <span class="cms-muted">{{ index + 1 }}</span>
                    </div>
                  </td>
                  <td>
                    <div class="cms-block-title cms-block-card__title">{{ pickText(block.label, uiLocale) }}</div>
                    <div class="cms-block-subtitle">
                      <span>{{ blockTypeLabel(block.blockType) }}</span>
                      <span>·</span>
                      <code class="cms-code-pill">{{ block.blockKey }}</code>
                      <span>·</span>
                      <span>{{ block.contents.length }} {{ t('itemsSuffix') }}</span>
                    </div>
                  </td>
                  <td>
                    <div style="display: flex; flex-wrap: wrap; gap: 4px">
                      <span :class="['cms-status', block.isVisible ? 'cms-status--visible' : 'cms-status--hidden']">
                        {{ block.isVisible ? t('visible') : t('hidden') }}
                      </span>
                      <span v-if="block.isFeatured" class="cms-badge cms-badge--featured">{{ t('featured') }}</span>
                    </div>
                  </td>
                  <td class="cms-table__actions">
                    <div class="cms-table__actions-inner">
                      <button type="button" class="cms-button cms-button--ghost cms-button--icon" data-action="toggle-visible" :aria-pressed="block.isVisible" :title="block.isVisible ? t('hidden') : t('visible')" @click="toggle(block, 'isVisible')">
                        <CmsIcon :name="block.isVisible ? 'eye' : 'eye-off'" :size="14" />
                      </button>
                      <button type="button" class="cms-button cms-button--ghost cms-button--icon" data-action="toggle-featured" :aria-pressed="block.isFeatured" :title="t('featured')" @click="toggle(block, 'isFeatured')">
                        <CmsIcon :name="block.isFeatured ? 'star-filled' : 'star'" :size="14" />
                      </button>
                      <button type="button" class="cms-button cms-button--ghost cms-button--icon" data-action="edit-block" :title="t('edit')" :aria-label="t('edit')" @click="blockDialog = { block }">
                        <CmsIcon name="edit" :size="14" />
                      </button>
                      <button type="button" class="cms-button cms-button--danger cms-button--icon" data-action="delete-block" :title="t('delete')" :aria-label="t('delete')" @click="removeBlock(block)">
                        <CmsIcon name="delete" :size="14" />
                      </button>
                    </div>
                  </td>
                </tr>

                <tr v-if="expandedBlocks[block.id]">
                  <td colspan="4" class="cms-subtable-cell">
                    <CmsContentList :block="block" :registry="registry" @changed="setContents(block, $event)" />
                  </td>
                </tr>
              </template>
              <tr v-if="!page.blocks.length">
                <td colspan="4" class="cms-muted" style="text-align: center; padding: 20px">{{ t('empty') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <CmsOrderBar v-if="sortable.dirty.value" :busy="busy" @save="saveBlockOrder" @cancel="sortable.reset()" />
      </template>

      <div v-else-if="activeTab === 'seo' && seoEnabled" class="cms-seo-grid">
        <div class="cms-seo-main">
          <div class="cms-card cms-form">
            <div class="cms-toolbar" style="border-bottom: 1px solid var(--cms-color-border); padding-bottom: 10px">
              <span style="font-weight: 700; font-size: 12px; letter-spacing: 0.05em">{{ t('seoProperties') }}</span>
              <span class="cms-toolbar__spacer" />
              <div class="cms-locale-switch" role="group" :aria-label="t('seoLocaleLabel')">
                <button
                  v-for="locale in locales"
                  :key="locale"
                  type="button"
                  :class="['cms-locale-switch__btn', { 'cms-locale-switch__btn--active': seoLocale === locale }]"
                  @click="seoLocale = locale"
                >
                  {{ locale.toUpperCase() }}
                </button>
              </div>
            </div>

            <div class="cms-grid-2">
              <div class="cms-field">
                <label class="cms-field__label">{{ t('seoMainKeyword') }}</label>
                <input
                  v-model="seoMainKeyword"
                  data-test="page-seo-main-keyword"
                  type="text"
                  class="cms-input"
                  :placeholder="t('seoMainKeywordPlaceholder')"
                />
              </div>
              <div class="cms-field">
                <label class="cms-field__label">{{ t('seoSecondaryKeyword') }}</label>
                <input
                  v-model="seoSecondaryKeyword"
                  data-test="page-seo-secondary-keyword"
                  type="text"
                  class="cms-input"
                  :placeholder="t('seoSecondaryKeywordPlaceholder')"
                />
              </div>
            </div>

            <div class="cms-field">
              <label class="cms-field__label">{{ t('seoSiteBaseUrl') }}</label>
              <input
                v-model="seoBaseUrl"
                type="text"
                class="cms-input cms-input--mono"
                :placeholder="t('seoSiteBaseUrlPlaceholder')"
              />
            </div>

            <p class="cms-muted" style="margin: 0">{{ t('seoPageHint') }}</p>

            <div class="cms-fieldset">
              <div class="cms-field">
                <span class="cms-field__label">{{ t('title') }} ({{ pageSeoInput.title.length }} {{ t('seoCharsUnit') }})</span>
                <span>{{ pageSeoInput.title || '—' }}</span>
              </div>
              <div class="cms-field">
                <span class="cms-field__label">{{ t('metaDescription') }}</span>
                <span class="cms-muted">{{ pageSeoInput.meta || '—' }}</span>
              </div>
              <div class="cms-field">
                <span class="cms-field__label">{{ t('seoUrlSlug') }}</span>
                <code class="cms-code-pill" style="width: fit-content">{{ pageSeoInput.url }}</code>
              </div>
            </div>
          </div>
        </div>

        <div class="cms-seo-sticky">
          <CmsSeoScorePanel :result="pageSeoResult" :default-expanded="true" />
        </div>
      </div>

      <CmsAuditLogPanel v-else-if="activeTab === 'history'" :page-id="page.id" />
    </div>

    <CmsBlockDialog v-if="blockDialog" :page-id="page.id" :block="blockDialog.block" @saved="onBlockSaved" @close="blockDialog = null" />
  </section>
  <section v-else class="cms-page-editor">
    <CmsErrorBox :error="error" />
    <p v-if="!error" class="cms-muted">{{ t('loading') }}</p>
  </section>
</template>
