<script setup lang="ts">
import { pickText, type CmsBlockDto, type CmsContentDto, type CmsRegistryDto } from '@mini-cms/contracts'
import { ref } from 'vue'
import { moveItem, useReorder } from '../composables/useReorder'
import { useCmsAdmin } from '../plugin'
import CmsContentDialog from './CmsContentDialog.vue'
import CmsErrorBox from './CmsErrorBox.vue'

const props = defineProps<{ block: CmsBlockDto; registry: CmsRegistryDto | null }>()
const emit = defineEmits<{ changed: [contents: CmsContentDto[]] }>()
const { api, t, uiLocale, confirm } = useCmsAdmin()

const editing = ref<CmsContentDto | null>(null)
const creating = ref(false)
const error = ref<unknown>(null)

const typeLabel = (type: string) => {
  const def = props.registry?.contentTypes.find((c) => c.type === type)
  return def ? pickText(def.label, uiLocale) : type
}

/** Summary line: the first string found in the payload (HTML tags stripped). */
const summary = (content: Record<string, unknown>): string => {
  for (const value of Object.values(content)) {
    if (typeof value === 'string' && value) return value
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const text = pickText(value as Record<string, string>, uiLocale)
      if (text) return text.replace(/<[^>]+>/g, ' ').trim().slice(0, 120)
    }
  }
  return ''
}

const persistOrder = async (next: CmsContentDto[]) => {
  const previous = props.block.contents
  emit('changed', next)
  try {
    await api.reorderContents(props.block.id, next.map((c) => c.id))
  } catch (e) {
    error.value = e
    emit('changed', previous)
  }
}
const reorder = useReorder((from, to) => void persistOrder(moveItem(props.block.contents, from, to)))

const onSaved = (saved: CmsContentDto) => {
  const exists = props.block.contents.some((c) => c.id === saved.id)
  emit('changed', exists ? props.block.contents.map((c) => (c.id === saved.id ? saved : c)) : [...props.block.contents, saved])
  editing.value = null
  creating.value = false
}

const remove = async (content: CmsContentDto) => {
  if (!(await confirm(t('confirmDelete')))) return
  try {
    await api.deleteContent(content.id)
    emit('changed', props.block.contents.filter((c) => c.id !== content.id))
  } catch (e) {
    error.value = e
  }
}
</script>

<template>
  <div class="cms-content-list">
    <p v-if="!block.contents.length" class="cms-muted">{{ t('noContents') }}</p>
    <ol v-else class="cms-content-list__items">
      <li
        v-for="(content, index) in block.contents"
        :key="content.id"
        :class="['cms-content-item', { 'cms-drop-target': reorder.over.value === index }]"
        v-bind="reorder.dragProps(index)"
      >
        <span class="cms-drag-handle" aria-hidden="true">⋮⋮</span>
        <span class="cms-badge">{{ typeLabel(content.contentType) }}</span>
        <span class="cms-content-item__summary">{{ summary(content.content) }}</span>
        <span class="cms-content-item__actions">
          <button type="button" class="cms-button cms-button--ghost" :disabled="index === 0" :aria-label="t('moveUp')" @click="reorder.moveUp(index)">↑</button>
          <button type="button" class="cms-button cms-button--ghost" :disabled="index === block.contents.length - 1" :aria-label="t('moveDown')" @click="reorder.moveDown(index, block.contents.length)">↓</button>
          <button type="button" class="cms-button cms-button--ghost" data-action="edit-content" @click="editing = content">{{ t('edit') }}</button>
          <button type="button" class="cms-button cms-button--danger" data-action="delete-content" @click="remove(content)">{{ t('delete') }}</button>
        </span>
      </li>
    </ol>
    <button type="button" class="cms-button cms-button--secondary" data-action="add-content" @click="creating = true">+ {{ t('addContent') }}</button>
    <CmsErrorBox :error="error" />
    <CmsContentDialog v-if="editing || creating" :block="block" :content="editing" @saved="onSaved" @close="editing = null; creating = false" />
  </div>
</template>
