<script setup lang="ts">
import { computed, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue?: Partial<Record<string, string>> | null
    locales: readonly string[]
    maxLength?: number
    multiline?: boolean
    required?: boolean
    placeholder?: string
    disabled?: boolean
  }>(),
  { modelValue: undefined, maxLength: undefined, multiline: false, required: false, placeholder: '', disabled: false },
)
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, string>] }>()

const active = ref(props.locales[0] ?? '')
const current = computed(() => props.modelValue?.[active.value] ?? '')

const update = (value: string) => {
  const next = Object.fromEntries(props.locales.map((l) => [l, props.modelValue?.[l] ?? '']))
  next[active.value] = value
  emit('update:modelValue', next)
}
const onInput = (e: Event) => update((e.target as HTMLInputElement | HTMLTextAreaElement).value)
const isMissing = (locale: string) => props.required && !(props.modelValue?.[locale] ?? '').trim()
</script>

<template>
  <div class="cms-localized-input">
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
    <textarea
      v-if="multiline"
      class="cms-input"
      rows="3"
      :value="current"
      :maxlength="maxLength"
      :placeholder="placeholder"
      :disabled="disabled"
      :lang="active"
      @input="onInput"
    />
    <input
      v-else
      class="cms-input"
      type="text"
      :value="current"
      :maxlength="maxLength"
      :placeholder="placeholder"
      :disabled="disabled"
      :lang="active"
      @input="onInput"
    />
    <small v-if="maxLength" class="cms-counter">{{ current.length }}/{{ maxLength }}</small>
  </div>
</template>
