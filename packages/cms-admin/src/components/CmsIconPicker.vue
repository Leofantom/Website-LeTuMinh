<script setup lang="ts">
import { inject } from 'vue'
import { CMS_ADMIN_KEY } from '../plugin'

withDefaults(defineProps<{ modelValue?: string | null; iconKeys: readonly string[] | null }>(), { modelValue: undefined })
const emit = defineEmits<{ 'update:modelValue': [value: string | undefined] }>()
// Works without the plugin installed (standalone component).
const t = inject(CMS_ADMIN_KEY, null)?.t ?? ((key: string) => key)
const onChange = (e: Event) => emit('update:modelValue', (e.target as HTMLSelectElement | HTMLInputElement).value || undefined)
</script>

<template>
  <div class="cms-icon-picker">
    <select v-if="iconKeys && iconKeys.length" class="cms-input" :value="modelValue ?? ''" @change="onChange">
      <option value="">{{ t('noIcon') }}</option>
      <option v-for="key in iconKeys" :key="key" :value="key">{{ key }}</option>
    </select>
    <input v-else class="cms-input" type="text" :value="modelValue ?? ''" placeholder="icon-key" @input="onChange" />
  </div>
</template>
