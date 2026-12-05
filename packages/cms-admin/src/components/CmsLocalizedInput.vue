<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { CMS_ACTIVE_LOCALE_KEY } from '../locale-context'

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

const injectedLocale = inject(CMS_ACTIVE_LOCALE_KEY, null)
const localActive = ref(props.locales[0] ?? '')
const active = computed({
  get: () => {
    const candidate = injectedLocale?.value ?? localActive.value
    return props.locales.includes(candidate) ? candidate : (props.locales[0] ?? '')
  },
  set: (value: string) => {
    if (injectedLocale) injectedLocale.value = value
    else localActive.value = value
  },
})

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
    <div v-if="!injectedLocale && locales.length > 1" class="cms-tabs" role="tablist">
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
    <div v-if="maxLength || injectedLocale" class="cms-field__header">
      <span v-if="injectedLocale" class="cms-muted">{{ active.toUpperCase() }}</span>
      <small v-if="maxLength" class="cms-counter" style="margin-left: auto">{{ current.length }}/{{ maxLength }}</small>
    </div>
  </div>
</template>
