<script setup lang="ts">
import { pickText, type CmsBlockDto, type CmsContentDto, type CmsRegistryDto } from '@mini-cms/contracts'
import { ref } from 'vue'
import { moveItem, useReorder } from '../composables/useReorder'
import { useCmsAdmin } from '../plugin'
import CmsContentDialog from './CmsContentDialog.vue'
import CmsErrorBox from './CmsErrorBox.vue'
import CmsIcon from './CmsIcon.vue'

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
    <div class="cms-subtable-wrap">
      <table class="cms-subtable">
        <thead>
          <tr>
            <th style="width: 32px"></th>
            <th style="width: 170px">{{ t('contentType') }}</th>
            <th>{{ t('contentCol') }}</th>
            <th style="width: 150px; text-align: right">{{ t('editCol') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(content, index) in block.contents"
            :key="content.id"
            :class="['cms-content-item-row', { 'cms-drop-target': reorder.over.value === index }]"
            v-bind="reorder.dragProps(index)"
          >
            <td>
              <span class="cms-drag-handle" aria-hidden="true"><CmsIcon name="grip" :size="14" /></span>
            </td>
            <td><span class="cms-badge">{{ typeLabel(content.contentType) }}</span></td>
            <td class="cms-content-summary">{{ summary(content.content) || '—' }}</td>
            <td class="cms-table__actions">
              <div class="cms-table__actions-inner">
                <button type="button" class="cms-button cms-button--ghost cms-button--icon" :disabled="index === 0" :aria-label="t('moveUp')" :title="t('moveUp')" @click="reorder.moveUp(index)">
                  <CmsIcon name="arrow-up" :size="13" />
                </button>
                <button type="button" class="cms-button cms-button--ghost cms-button--icon" :disabled="index === block.contents.length - 1" :aria-label="t('moveDown')" :title="t('moveDown')" @click="reorder.moveDown(index, block.contents.length)">
                  <CmsIcon name="arrow-down" :size="13" />
                </button>
                <button type="button" class="cms-button cms-button--ghost cms-button--icon" data-action="edit-content" :title="t('edit')" :aria-label="t('edit')" @click="editing = content">
                  <CmsIcon name="edit" :size="14" />
                </button>
                <button type="button" class="cms-button cms-button--danger cms-button--icon" data-action="delete-content" :title="t('delete')" :aria-label="t('delete')" @click="remove(content)">
                  <CmsIcon name="delete" :size="14" />
                </button>
              </div>
            </td>
          </tr>
          <tr v-if="!block.contents.length">
            <td colspan="4" class="cms-muted" style="text-align: center; padding: 14px">{{ t('noContents') }}</td>
          </tr>
          <tr>
            <td colspan="4" style="padding: 6px 10px">
              <button type="button" class="cms-button cms-button--ghost cms-add-inline-btn" data-action="add-content" @click="creating = true">
                <CmsIcon name="plus" :size="14" />
                <span>{{ t('addContent') }}</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <CmsErrorBox :error="error" style="margin-top: 8px" />
    <CmsContentDialog v-if="editing || creating" :block="block" :content="editing" @saved="onSaved" @close="editing = null; creating = false" />
  </div>
</template>
