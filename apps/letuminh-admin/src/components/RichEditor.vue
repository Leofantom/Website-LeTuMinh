<script setup lang="ts">
import { useCmsAdmin, type RichTextEditorAdapter } from '@mini-cms/admin'
import { onMounted, ref } from 'vue'
import { prepareTinymce } from '../library/editors'

const props = defineProps<{ modelValue: string; adapter: RichTextEditorAdapter; placeholder?: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const { api } = useCmsAdmin()
const ready = ref(false)
const failed = ref('')

onMounted(async () => {
  try {
    await prepareTinymce()
    ready.value = true
  } catch (e) {
    failed.value = (e as Error).message || 'Không tải được trình soạn thảo.'
  }
})

/** Images inserted, pasted or dropped into the editor are uploaded (WebP, at most 1920px) and linked by URL. */
const uploadImage = async (file: File) => {
  const { objectKey } = await api.uploadImage(file, 'content')
  return (await api.previewUrl(objectKey)).url
}
</script>

<template>
  <p v-if="failed" class="cms-error">{{ failed }}</p>
  <component
    :is="props.adapter.component"
    v-else-if="ready"
    class="lt-editor"
    :model-value="modelValue"
    :placeholder="placeholder"
    :upload-image="uploadImage"
    @update:model-value="(v: string) => emit('update:modelValue', v)"
  />
  <div v-else class="lt-editor lt-editor--loading">Đang mở trình soạn thảo…</div>
</template>
