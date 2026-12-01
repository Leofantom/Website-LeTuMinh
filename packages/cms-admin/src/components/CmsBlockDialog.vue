<script setup lang="ts">
import { pickText, type CmsBlockDto, type CmsRegistryDto } from '@mini-cms/contracts'
import { onMounted, ref } from 'vue'
import { useCmsAdmin } from '../plugin'
import CmsDialog from './CmsDialog.vue'
import CmsErrorBox from './CmsErrorBox.vue'
import CmsIconPicker from './CmsIconPicker.vue'
import CmsLocalizedInput from './CmsLocalizedInput.vue'

const props = withDefaults(defineProps<{ pageId: string; block?: CmsBlockDto | null }>(), { block: null })
const emit = defineEmits<{ saved: [block: CmsBlockDto]; close: [] }>()
const { api, t, uiLocale, loadRegistry } = useCmsAdmin()

const registry = ref<CmsRegistryDto | null>(null)
const form = ref({
  blockType: props.block?.blockType ?? '',
  blockKey: props.block?.blockKey ?? '',
  label: { ...(props.block?.label ?? {}) } as Record<string, string>,
  icon: props.block?.icon ?? undefined,
  isVisible: props.block?.isVisible ?? true,
  isFeatured: props.block?.isFeatured ?? false,
})
const saving = ref(false)
const error = ref<unknown>(null)

onMounted(async () => {
  try {
    registry.value = await loadRegistry()
    if (!form.value.blockType) form.value.blockType = registry.value.blockTypes[0]?.type ?? ''
  } catch (e) {
    error.value = e
  }
})

const save = async () => {
  saving.value = true
  error.value = null
  const { blockType, blockKey, label, icon, isVisible, isFeatured } = form.value
  try {
    const saved = props.block
      ? await api.updateBlock(props.block.id, { blockKey, label, icon: icon ?? null, isVisible, isFeatured })
      : await api.createBlock(props.pageId, { blockKey, blockType, label, ...(icon ? { icon } : {}), isVisible, isFeatured })
    emit('saved', saved)
  } catch (e) {
    error.value = e
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <CmsDialog :title="block ? t('edit') : t('addBlock')" @close="emit('close')">
    <form class="cms-form" @submit.prevent="save">
      <div class="cms-field">
        <label class="cms-field__label">{{ t('blockType') }}</label>
        <select v-model="form.blockType" class="cms-input" name="blockType" :disabled="Boolean(block)">
          <option v-for="b in registry?.blockTypes ?? []" :key="b.type" :value="b.type">{{ pickText(b.label, uiLocale) }}</option>
        </select>
      </div>
      <div class="cms-field">
        <label class="cms-field__label">{{ t('blockKey') }}<span class="cms-required">*</span></label>
        <input v-model="form.blockKey" class="cms-input" name="blockKey" required pattern="[a-z0-9]+(-[a-z0-9]+)*" />
        <small class="cms-hint">{{ t('blockKeyHint') }}</small>
      </div>
      <div class="cms-field">
        <label class="cms-field__label">{{ t('label') }}<span class="cms-required">*</span></label>
        <CmsLocalizedInput v-model="form.label" :locales="registry?.locales ?? ['vi']" :max-length="200" required />
      </div>
      <div class="cms-field">
        <label class="cms-field__label">{{ t('icon') }}</label>
        <CmsIconPicker v-model="form.icon" :icon-keys="registry?.iconKeys ?? null" />
      </div>
      <label class="cms-check"><input v-model="form.isVisible" type="checkbox" /> {{ t('visible') }}</label>
      <label class="cms-check"><input v-model="form.isFeatured" type="checkbox" /> {{ t('featured') }}</label>
      <CmsErrorBox :error="error" />
      <footer class="cms-form__actions">
        <button type="button" class="cms-button cms-button--ghost" @click="emit('close')">{{ t('cancel') }}</button>
        <button type="submit" class="cms-button cms-button--primary" :disabled="saving">{{ t('save') }}</button>
      </footer>
    </form>
  </CmsDialog>
</template>
