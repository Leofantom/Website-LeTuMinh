<script setup lang="ts">
import { ref } from 'vue'
import CmsRichTextEditor from './CmsRichTextEditor.vue'

const props = withDefaults(
  defineProps<{ modelValue?: Partial<Record<string, string>> | null; locales: readonly string[]; required?: boolean; disabled?: boolean }>(),
  { modelValue: undefined, required: false, disabled: false },
)
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, string>] }>()
const active = ref(props.locales[0] ?? '')

const update = (value: string) => {
  const next = Object.fromEntries(props.locales.map((l) => [l, props.modelValue?.[l] ?? '']))
  next[active.value] = value
  emit('update:modelValue', next)
}
const isMissing = (locale: string) => props.required && !(props.modelValue?.[locale] ?? '').trim()
</script>

<template>
  <div class="cms-localized-richtext">
    <div class="cms-tabs" role="tablist">
      <button
        v-for="locale in locales"
        :key="locale"
        type="button"
        role="tab"
        :aria-selected="locale === active"
        :class="['cms-tab', { 'cms-tab--active': locale === active, 'cms-tab--missing': isMissing(locale) }]"
        @click="active = locale"
      >
        {{ locale.toUpperCase() }}
      </button>
    </div>
    <!-- keyed by locale: one editor instance per language so undo histories do not mix -->
    <CmsRichTextEditor :key="active" :model-value="modelValue?.[active] ?? ''" :disabled="disabled" @update:model-value="update" />
  </div>
</template>
