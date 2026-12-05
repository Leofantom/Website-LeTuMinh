<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref } from 'vue'
import { CMS_ACTIVE_LOCALE_KEY } from '../locale-context'
import { CMS_ADMIN_KEY } from '../plugin'
import CmsIcon from './CmsIcon.vue'
import CmsRichTextEditor from './CmsRichTextEditor.vue'

const props = withDefaults(
  defineProps<{ modelValue?: Partial<Record<string, string>> | null; locales: readonly string[]; required?: boolean; disabled?: boolean }>(),
  { modelValue: undefined, required: false, disabled: false },
)
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, string>] }>()

const t = inject(CMS_ADMIN_KEY, null)?.t ?? ((key: string) => key)
const injectedLocale = inject(CMS_ACTIVE_LOCALE_KEY, null)
const localActive = ref(props.locales[0] ?? '')
const isExpanded = ref(false)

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

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isExpanded.value) isExpanded.value = false
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))

const update = (value: string) => {
  const next = Object.fromEntries(props.locales.map((l) => [l, props.modelValue?.[l] ?? '']))
  next[active.value] = value
  emit('update:modelValue', next)
}
const isMissing = (locale: string) => props.required && !(props.modelValue?.[locale] ?? '').trim()
</script>

<template>
  <div class="cms-localized-richtext">
    <div v-if="isExpanded" class="cms-richtext-backdrop" @click="isExpanded = false" />

    <div :class="['cms-richtext-box', { 'cms-richtext-box--expanded': isExpanded }]">
      <div class="cms-richtext-toolbar">
        <div class="cms-richtext-toolbar__left">
          <div v-if="locales.length > 1 && (!injectedLocale || isExpanded)" class="cms-tabs" role="tablist" style="margin-bottom: 0">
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
          <span v-else class="cms-muted">{{ active.toUpperCase() }}</span>
        </div>

        <button
          type="button"
          data-action="expand-richtext"
          :class="['cms-richtext-expand-btn', { 'cms-richtext-expand-btn--active': isExpanded }]"
          :title="isExpanded ? t('minimize') : t('maximize')"
          @click="isExpanded = !isExpanded"
        >
          <CmsIcon :name="isExpanded ? 'minimize' : 'maximize'" :size="13" />
          <span>{{ isExpanded ? t('minimize') : t('maximize') }}</span>
        </button>
      </div>

      <!-- keyed by locale: one editor instance per language so undo histories do not mix -->
      <CmsRichTextEditor :key="active" :model-value="modelValue?.[active] ?? ''" :disabled="disabled" @update:model-value="update" />
    </div>
  </div>
</template>
