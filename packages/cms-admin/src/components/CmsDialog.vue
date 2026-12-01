<script setup lang="ts">
import CmsIcon from './CmsIcon.vue'

withDefaults(
  defineProps<{
    title: string
    locales?: readonly string[]
    activeLocale?: string
  }>(),
  { locales: undefined, activeLocale: undefined },
)
const emit = defineEmits<{
  close: []
  'update:activeLocale': [locale: string]
}>()
</script>

<template>
  <div class="cms-dialog-backdrop" @click.self="emit('close')" @keydown.esc="emit('close')">
    <div class="cms-dialog" role="dialog" aria-modal="true" :aria-label="title">
      <header class="cms-dialog__header">
        <h3>{{ title }}</h3>
        <div class="cms-dialog__header-right">
          <div v-if="locales && locales.length > 1" class="cms-locale-switch" role="group" aria-label="Language">
            <button
              v-for="locale in locales"
              :key="locale"
              type="button"
              :data-locale="locale"
              :class="['cms-locale-switch__btn', { 'cms-locale-switch__btn--active': locale === activeLocale }]"
              @click="emit('update:activeLocale', locale)"
            >
              {{ locale.toUpperCase() }}
            </button>
          </div>
          <button type="button" class="cms-button cms-button--ghost cms-button--icon" aria-label="Đóng" @click="emit('close')">
            <CmsIcon name="close" :size="16" />
          </button>
        </div>
      </header>
      <div class="cms-dialog__body"><slot /></div>
    </div>
  </div>
</template>
