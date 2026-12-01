<script setup lang="ts">
import { pickText, type CmsBlockDto, type CmsContentDto, type CmsRegistryDto } from '@mini-cms/contracts'
import { computed, onMounted, provide, ref, toRaw } from 'vue'
import { CMS_ACTIVE_LOCALE_KEY } from '../locale-context'
import { useCmsAdmin } from '../plugin'
import { defaultFor, type JsonSchema } from '../schema/json-schema'
import CmsDialog from './CmsDialog.vue'
import CmsErrorBox from './CmsErrorBox.vue'
import CmsSchemaForm from './CmsSchemaForm.vue'

const props = withDefaults(defineProps<{ block: CmsBlockDto; content?: CmsContentDto | null; contentType?: string }>(), {
  content: null,
  contentType: undefined,
})
const emit = defineEmits<{ saved: [content: CmsContentDto]; close: [] }>()
const { api, editors, t, uiLocale, loadRegistry } = useCmsAdmin()

const registry = ref<CmsRegistryDto | null>(null)
const selectedType = ref(props.content?.contentType ?? props.contentType ?? '')
// Props usually come from reactive state (a Proxy), which structuredClone rejects → clone the raw object.
const initialSnapshot = props.content ? structuredClone(toRaw(props.content).content) : {}
const model = ref<Record<string, unknown>>(structuredClone(initialSnapshot))
const saving = ref(false)
const error = ref<unknown>(null)

const locales = computed(() => registry.value?.locales ?? ['vi'])
const activeLocale = ref(uiLocale)
provide(CMS_ACTIVE_LOCALE_KEY, activeLocale)

const allowedTypes = computed(() => {
  const block = registry.value?.blockTypes.find((b) => b.type === props.block.blockType)
  return registry.value?.contentTypes.filter((c) => block?.allowedContentTypes.includes(c.type)) ?? []
})
const typeDef = computed(() => registry.value?.contentTypes.find((c) => c.type === selectedType.value))
const customEditor = computed(() => editors[selectedType.value])
const mediaPreset = computed(() => {
  const presets = Object.keys(registry.value?.mediaPresets ?? {})
  return presets.includes('content') ? 'content' : (presets[0] ?? 'content')
})
const isDirty = computed(() => (props.content ? JSON.stringify(model.value) !== JSON.stringify(initialSnapshot) : true))

const resetModel = () => {
  if (props.content || !typeDef.value || !registry.value) return
  model.value = (defaultFor(typeDef.value.jsonSchema as JsonSchema, registry.value.locales) ?? {}) as Record<string, unknown>
}

onMounted(async () => {
  try {
    registry.value = await loadRegistry()
    if (!registry.value.locales.includes(activeLocale.value)) {
      activeLocale.value = registry.value.defaultLocale ?? registry.value.locales[0] ?? 'vi'
    }
    if (!selectedType.value) selectedType.value = allowedTypes.value[0]?.type ?? ''
    resetModel()
  } catch (e) {
    error.value = e
  }
})

const changeType = (type: string) => {
  selectedType.value = type
  resetModel()
}

const save = async () => {
  saving.value = true
  error.value = null
  try {
    const saved = props.content
      ? await api.updateContent(props.content.id, model.value)
      : await api.createContent(props.block.id, { contentType: selectedType.value, content: model.value })
    emit('saved', saved)
  } catch (e) {
    error.value = e
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <CmsDialog
    :title="content ? t('edit') : t('addContent')"
    :locales="locales"
    :active-locale="activeLocale"
    @update:active-locale="activeLocale = $event"
    @close="emit('close')"
  >
    <form class="cms-form" @submit.prevent="save">
      <div v-if="!content" class="cms-field">
        <label class="cms-field__label">{{ t('contentType') }}</label>
        <select class="cms-input" name="contentType" :value="selectedType" @change="changeType(($event.target as HTMLSelectElement).value)">
          <option v-for="c in allowedTypes" :key="c.type" :value="c.type">{{ pickText(c.label, uiLocale) }}</option>
        </select>
      </div>

      <template v-if="registry && typeDef">
        <component :is="customEditor" v-if="customEditor" v-model="model" :content-type="typeDef" :locales="registry.locales" />
        <CmsSchemaForm
          v-else
          v-model="model"
          :content-type="typeDef"
          :locales="registry.locales"
          :icon-keys="registry.iconKeys"
          :ui-locale="uiLocale"
          :media-preset="mediaPreset"
        />
      </template>

      <CmsErrorBox :error="error" />
      <footer class="cms-form__actions">
        <span v-if="content && isDirty" class="cms-unsaved">{{ t('unsavedChanges') }}</span>
        <button type="button" class="cms-button cms-button--secondary" @click="emit('close')">{{ t('close') }}</button>
        <button type="submit" class="cms-button cms-button--primary" :disabled="saving || !selectedType">{{ t('save') }}</button>
      </footer>
    </form>
  </CmsDialog>
</template>
