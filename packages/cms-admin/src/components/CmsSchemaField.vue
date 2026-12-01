<script setup lang="ts">
import { pickText } from '@mini-cms/contracts'
import { computed } from 'vue'
import { childPath, defaultFor, kindOf, unwrap, type JsonSchema, type SchemaFieldContext } from '../schema/json-schema'
import CmsIconPicker from './CmsIconPicker.vue'
import CmsImageField from './CmsImageField.vue'
import CmsLocalizedInput from './CmsLocalizedInput.vue'
import CmsLocalizedRichText from './CmsLocalizedRichText.vue'

defineOptions({ name: 'CmsSchemaField' })

const props = defineProps<{
  schema: JsonSchema
  modelValue: unknown
  name: string
  path: string
  required: boolean
  ctx: SchemaFieldContext
}>()
const emit = defineEmits<{ 'update:modelValue': [value: unknown] }>()

const resolved = computed(() => unwrap(props.schema))
const kind = computed(() => kindOf(props.schema, props.ctx.mediaFields.includes(props.path)))
const label = computed(() => {
  const l = props.ctx.fieldLabels[props.path]
  return l ? pickText(l, props.ctx.uiLocale) : props.name
})
const maxLength = computed(() => (resolved.value.maxLength as number | undefined) ?? undefined)

const objectValue = computed(() => (props.modelValue && typeof props.modelValue === 'object' ? (props.modelValue as Record<string, unknown>) : {}))
const arrayValue = computed(() => (Array.isArray(props.modelValue) ? (props.modelValue as unknown[]) : []))
// Type-narrowed values for the template (templates cannot use `A | B` casts).
const localizedValue = computed(() =>
  props.modelValue && typeof props.modelValue === 'object' ? (props.modelValue as Record<string, string>) : undefined,
)
const stringValue = computed(() => (typeof props.modelValue === 'string' ? props.modelValue : undefined))
const maxItems = computed(() => resolved.value.maxItems as number | undefined)
const minItems = computed(() => (resolved.value.minItems as number | undefined) ?? 0)

const setProp = (key: string, value: unknown) => {
  const next = { ...objectValue.value }
  if (value === undefined) delete next[key]
  else next[key] = value
  emit('update:modelValue', next)
}
const setItem = (index: number, value: unknown) => {
  const next = [...arrayValue.value]
  next[index] = value
  emit('update:modelValue', next)
}
const addItem = () => emit('update:modelValue', [...arrayValue.value, defaultFor(resolved.value.items ?? {}, props.ctx.locales)])
const removeItem = (index: number) => emit('update:modelValue', arrayValue.value.filter((_, i) => i !== index))

const onNumber = (e: Event) => {
  const raw = (e.target as HTMLInputElement).value
  emit('update:modelValue', raw === '' ? undefined : Number(raw))
}
const onString = (e: Event) => emit('update:modelValue', (e.target as HTMLInputElement | HTMLSelectElement).value)
</script>

<template>
  <div class="cms-field" :data-field="path" :data-kind="kind">
    <label v-if="kind !== 'object'" class="cms-field__label">
      {{ label }}<span v-if="required" class="cms-required" aria-hidden="true">*</span>
    </label>

    <CmsLocalizedInput
      v-if="kind === 'localized'"
      :model-value="localizedValue"
      :locales="ctx.locales"
      :max-length="maxLength"
      :multiline="!maxLength || maxLength > 200"
      :required="required"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <CmsLocalizedRichText
      v-else-if="kind === 'localized-html'"
      :model-value="localizedValue"
      :locales="ctx.locales"
      :required="required"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <CmsIconPicker
      v-else-if="kind === 'icon'"
      :model-value="stringValue"
      :icon-keys="ctx.iconKeys"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <CmsImageField
      v-else-if="kind === 'media'"
      :model-value="stringValue"
      :preset="ctx.mediaPreset"
      @update:model-value="emit('update:modelValue', $event)"
    />
    <select v-else-if="kind === 'enum'" class="cms-input" :value="modelValue ?? ''" @change="onString">
      <option v-if="!required" value="" />
      <option v-for="option in resolved.enum" :key="String(option)" :value="option">{{ option }}</option>
    </select>
    <input
      v-else-if="kind === 'number'"
      class="cms-input"
      type="number"
      :value="modelValue ?? ''"
      :min="resolved.minimum"
      :max="resolved.maximum"
      :step="resolved.type === 'integer' ? 1 : 'any'"
      @input="onNumber"
    />
    <input
      v-else-if="kind === 'boolean'"
      type="checkbox"
      :checked="Boolean(modelValue)"
      @change="emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
    />
    <div v-else-if="kind === 'array'" class="cms-field__array">
      <div v-for="(item, index) in arrayValue" :key="index" class="cms-field__array-item">
        <CmsSchemaField
          :schema="resolved.items ?? {}"
          :model-value="item"
          :name="`${name} #${index + 1}`"
          :path="childPath(path, index)"
          :required="true"
          :ctx="ctx"
          @update:model-value="setItem(index, $event)"
        />
        <button type="button" class="cms-button cms-button--ghost" data-action="remove" :disabled="arrayValue.length <= minItems" @click="removeItem(index)">
          {{ ctx.t('remove') }}
        </button>
      </div>
      <button type="button" class="cms-button cms-button--secondary" data-action="add" :disabled="maxItems !== undefined && arrayValue.length >= maxItems" @click="addItem">
        + {{ ctx.t('add') }}
      </button>
    </div>
    <fieldset v-else-if="kind === 'object'" class="cms-fieldset">
      <legend v-if="path">{{ label }}</legend>
      <CmsSchemaField
        v-for="(child, key) in resolved.properties"
        :key="key"
        :schema="child"
        :model-value="objectValue[key]"
        :name="String(key)"
        :path="childPath(path, String(key))"
        :required="(resolved.required ?? []).includes(String(key))"
        :ctx="ctx"
        @update:model-value="setProp(String(key), $event)"
      />
    </fieldset>
    <input v-else class="cms-input" type="text" :value="modelValue ?? ''" @input="onString" />
  </div>
</template>
