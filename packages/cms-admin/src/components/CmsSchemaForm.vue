<script setup lang="ts">
import type { CmsRegistryContentTypeDto } from '@mini-cms/contracts'
import { computed } from 'vue'
import { useCmsAdmin } from '../plugin'
import type { JsonSchema, SchemaFieldContext } from '../schema/json-schema'
import CmsSchemaField from './CmsSchemaField.vue'

/** Form generated from the content type JSON Schema (used when no custom editor is registered). */
const props = withDefaults(
  defineProps<{
    contentType: CmsRegistryContentTypeDto
    modelValue: Record<string, unknown>
    locales: readonly string[]
    iconKeys: readonly string[] | null
    uiLocale?: string
    mediaPreset?: string
  }>(),
  { uiLocale: 'vi', mediaPreset: 'content' },
)
const emit = defineEmits<{ 'update:modelValue': [value: Record<string, unknown>] }>()
const { t } = useCmsAdmin()

const schema = computed(() => props.contentType.jsonSchema as JsonSchema)
const ctx = computed<SchemaFieldContext>(() => ({
  locales: props.locales,
  iconKeys: props.iconKeys,
  mediaFields: props.contentType.mediaFields,
  fieldLabels: props.contentType.fieldLabels,
  uiLocale: props.uiLocale,
  mediaPreset: props.mediaPreset,
  t,
}))
</script>

<template>
  <div class="cms-schema-form">
    <CmsSchemaField
      :schema="schema"
      :model-value="modelValue"
      name=""
      path=""
      :required="true"
      :ctx="ctx"
      @update:model-value="emit('update:modelValue', $event as Record<string, unknown>)"
    />
  </div>
</template>
