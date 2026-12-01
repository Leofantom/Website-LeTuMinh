<script setup lang="ts">
import { ref, watch } from 'vue'
import { useCmsAdmin } from '../plugin'

const props = withDefaults(defineProps<{ modelValue?: string | null; preset: string; disabled?: boolean }>(), {
  modelValue: undefined,
  disabled: false,
})
const emit = defineEmits<{ 'update:modelValue': [value: string | undefined] }>()
const { api, t } = useCmsAdmin()

const previewUrl = ref<string | null>(null)
const uploading = ref(false)
const error = ref<string | null>(null)

watch(
  () => props.modelValue,
  async (key) => {
    previewUrl.value = null
    if (!key) return
    try {
      previewUrl.value = (await api.previewUrl(key)).url
    } catch {
      previewUrl.value = null
    }
  },
  { immediate: true },
)

const onFile = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  uploading.value = true
  error.value = null
  try {
    const { objectKey } = await api.uploadImage(file, props.preset)
    emit('update:modelValue', objectKey)
  } catch (e) {
    error.value = (e as Error).message
  } finally {
    uploading.value = false
    input.value = ''
  }
}
</script>

<template>
  <div class="cms-image-field">
    <img v-if="previewUrl" class="cms-image-field__preview" :src="previewUrl" alt="" />
    <code v-if="modelValue" class="cms-image-field__key">{{ modelValue }}</code>
    <div class="cms-image-field__actions">
      <label class="cms-button cms-button--secondary">
        {{ uploading ? t('uploading') : t('chooseImage') }}
        <input type="file" accept="image/*" hidden :disabled="disabled || uploading" @change="onFile" />
      </label>
      <button v-if="modelValue" type="button" class="cms-button cms-button--ghost" :disabled="disabled" @click="emit('update:modelValue', undefined)">
        {{ t('removeImage') }}
      </button>
    </div>
    <p v-if="error" class="cms-error" role="alert">{{ error }}</p>
  </div>
</template>
