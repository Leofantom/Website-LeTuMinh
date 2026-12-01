<script setup lang="ts">
import { pickText, type CmsBlockDto, type CmsContentDto, type CmsPageDto, type CmsRegistryDto } from '@mini-cms/contracts'
import { computed, onMounted, ref } from 'vue'
import type { PageTransition } from '../api/cms-admin-api'
import { moveItem, useReorder } from '../composables/useReorder'
import { useCmsAdmin } from '../plugin'
import CmsAuditLogPanel from './CmsAuditLogPanel.vue'
import CmsBlockDialog from './CmsBlockDialog.vue'
import CmsContentList from './CmsContentList.vue'
import CmsErrorBox from './CmsErrorBox.vue'
import CmsImageField from './CmsImageField.vue'
import CmsLocalizedInput from './CmsLocalizedInput.vue'

const props = defineProps<{ pageId: string }>()
const emit = defineEmits<{
  preview: [info: { slug: string; token: string; previewPath: string }]
  back: []
}>()
const { api, t, uiLocale, confirm, loadRegistry } = useCmsAdmin()

const page = ref<CmsPageDto | null>(null)
const registry = ref<CmsRegistryDto | null>(null)
const error = ref<unknown>(null)
const busy = ref(false)
const info = ref({ title: {} as Record<string, string>, slug: '', metaDescription: {} as Record<string, string>, ogImageKey: undefined as string | undefined })
const blockDialog = ref<{ block: CmsBlockDto | null } | null>(null)
const showHistory = ref(false)
const savedNotice = ref(false)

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
    syncInfo(p)
  })
}
onMounted(load)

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

const transition = async (action: PageTransition) => {
  const p = page.value
  if (!p) return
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

const persistBlockOrder = async (blocks: CmsBlockDto[]) => {
  const p = page.value
  if (!p) return
  const previous = p.blocks
  page.value = { ...p, blocks }
  const ok = await run(() => api.reorderBlocks(p.id, blocks.map((b) => b.id)))
  if (!ok && page.value) page.value = { ...page.value, blocks: previous }
}
const reorder = useReorder((from, to) => {
  if (page.value) void persistBlockOrder(moveItem(page.value.blocks, from, to))
})

const toggle = async (block: CmsBlockDto, field: 'isVisible' | 'isFeatured') => {
  const updated = await run(() => api.updateBlock(block.id, { [field]: !block[field] }))
  if (updated) replaceBlock(updated)
}

const removeBlock = async (block: CmsBlockDto) => {
  if (!page.value || !(await confirm(t('confirmDelete')))) return
  const ok = await run(() => api.deleteBlock(block.id))
  if (ok && page.value) page.value = { ...page.value, blocks: page.value.blocks.filter((b) => b.id !== block.id) }
}

const setContents = (block: CmsBlockDto, contents: CmsContentDto[]) => replaceBlock({ ...block, contents })
const onBlockSaved = (block: CmsBlockDto) => {
  replaceBlock(block)
  blockDialog.value = null
}
</script>

<template>
  <section v-if="page" class="cms-page-editor">
    <header class="cms-toolbar">
      <button type="button" class="cms-button cms-button--ghost" data-action="back" @click="emit('back')">← {{ t('back') }}</button>
      <h2>{{ pickText(page.title, uiLocale) }}</h2>
      <span :class="['cms-status', `cms-status--${page.status}`]" :title="page.status">{{ t(`status_${page.status}`) }} · {{ page.status }}</span>
      <span class="cms-toolbar__spacer" />
      <button type="button" class="cms-button cms-button--secondary" data-action="preview" :disabled="busy" @click="preview">{{ t('preview') }}</button>
      <button v-if="page.status !== 'published'" type="button" class="cms-button cms-button--primary" data-action="publish" :disabled="busy" @click="transition('publish')">{{ t('publish') }}</button>
      <button v-else type="button" class="cms-button cms-button--secondary" data-action="unpublish" :disabled="busy" @click="transition('unpublish')">{{ t('unpublish') }}</button>
      <button v-if="page.status !== 'archived'" type="button" class="cms-button cms-button--ghost" data-action="archive" :disabled="busy" @click="transition('archive')">{{ t('archive') }}</button>
    </header>

    <CmsErrorBox :error="error" />

    <details class="cms-card" open>
      <summary>{{ t('pageInfo') }}</summary>
      <form class="cms-form" @submit.prevent="saveInfo">
        <div class="cms-field">
          <label class="cms-field__label">{{ t('title') }}<span class="cms-required">*</span></label>
          <CmsLocalizedInput v-model="info.title" :locales="locales" :max-length="450" required />
        </div>
        <div class="cms-field">
          <label class="cms-field__label">{{ t('slug') }}</label>
          <input v-model="info.slug" class="cms-input" name="slug" :disabled="isFixed" pattern="[a-z0-9]+(-[a-z0-9]+)*" />
        </div>
        <div class="cms-field">
          <label class="cms-field__label">{{ t('metaDescription') }}</label>
          <CmsLocalizedInput v-model="info.metaDescription" :locales="locales" :max-length="650" multiline />
        </div>
        <div class="cms-field">
          <label class="cms-field__label">{{ t('ogImage') }}</label>
          <CmsImageField v-model="info.ogImageKey" :preset="ogPreset" />
        </div>
        <footer class="cms-form__actions">
          <span v-if="savedNotice" class="cms-muted">{{ t('saved') }} ✓</span>
          <button type="submit" class="cms-button cms-button--primary" :disabled="busy">{{ t('save') }}</button>
        </footer>
      </form>
    </details>

    <div class="cms-toolbar">
      <h3>{{ t('blocks') }}</h3>
      <span class="cms-toolbar__spacer" />
      <button type="button" class="cms-button cms-button--secondary" data-action="history" @click="showHistory = !showHistory">{{ t('history') }}</button>
      <button type="button" class="cms-button cms-button--primary" data-action="add-block" @click="blockDialog = { block: null }">+ {{ t('addBlock') }}</button>
    </div>

    <ol class="cms-block-list">
      <li
        v-for="(block, index) in page.blocks"
        :key="block.id"
        :class="['cms-block-card', { 'cms-block-card--hidden': !block.isVisible, 'cms-drop-target': reorder.over.value === index }]"
        v-bind="reorder.dragProps(index)"
      >
        <header class="cms-block-card__header">
          <span class="cms-drag-handle" aria-hidden="true">⋮⋮</span>
          <strong class="cms-block-card__title">{{ pickText(block.label, uiLocale) }}</strong>
          <span class="cms-badge">{{ blockTypeLabel(block.blockType) }}</span>
          <code class="cms-muted">{{ block.blockKey }}</code>
          <span class="cms-toolbar__spacer" />
          <button type="button" class="cms-button cms-button--ghost" data-action="move-up" :disabled="index === 0" :aria-label="t('moveUp')" @click="reorder.moveUp(index)">↑</button>
          <button type="button" class="cms-button cms-button--ghost" data-action="move-down" :disabled="index === page.blocks.length - 1" :aria-label="t('moveDown')" @click="reorder.moveDown(index, page.blocks.length)">↓</button>
          <button type="button" class="cms-button cms-button--ghost" data-action="toggle-visible" :aria-pressed="block.isVisible" @click="toggle(block, 'isVisible')">
            {{ block.isVisible ? t('visible') : t('hidden') }}
          </button>
          <button type="button" class="cms-button cms-button--ghost" data-action="toggle-featured" :aria-pressed="block.isFeatured" @click="toggle(block, 'isFeatured')">
            {{ block.isFeatured ? '★' : '☆' }} {{ t('featured') }}
          </button>
          <button type="button" class="cms-button cms-button--ghost" data-action="edit-block" @click="blockDialog = { block }">{{ t('edit') }}</button>
          <button type="button" class="cms-button cms-button--danger" data-action="delete-block" @click="removeBlock(block)">{{ t('delete') }}</button>
        </header>
        <CmsContentList :block="block" :registry="registry" @changed="setContents(block, $event)" />
      </li>
    </ol>

    <CmsAuditLogPanel v-if="showHistory" :page-id="page.id" />
    <CmsBlockDialog v-if="blockDialog" :page-id="page.id" :block="blockDialog.block" @saved="onBlockSaved" @close="blockDialog = null" />
  </section>
  <section v-else class="cms-page-editor">
    <CmsErrorBox :error="error" />
    <p v-if="!error" class="cms-muted">{{ t('loading') }}</p>
  </section>
</template>
