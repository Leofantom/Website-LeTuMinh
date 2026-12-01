<script setup lang="ts">
import { useCmsAdmin } from '../plugin'

withDefaults(defineProps<{ modelValue?: string; disabled?: boolean; placeholder?: string; preset?: string }>(), {
  modelValue: '',
  disabled: false,
  placeholder: '',
  preset: 'content',
})
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const { api, richText } = useCmsAdmin()

/** Images pasted/inserted in the editor: upload via preset, insert a preview URL (the server normalizes it on save). */
const uploadImage = (preset: string) => async (file: File) => {
  const { objectKey } = await api.uploadImage(file, preset)
  return (await api.previewUrl(objectKey)).url
}
</script>

<template>
  <component
    :is="richText.component"
    class="cms-richtext"
    :model-value="modelValue"
    :disabled="disabled"
    :placeholder="placeholder"
    :upload-image="uploadImage(preset)"
    @update:model-value="(v: string) => emit('update:modelValue', v)"
  />
</template>
