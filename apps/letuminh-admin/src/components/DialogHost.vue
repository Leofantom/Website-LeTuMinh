<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { dialog, toasts } from '../ui'

const okButton = ref<HTMLButtonElement | null>(null)
watch(
  () => dialog.current,
  async (current) => {
    if (!current) return
    await nextTick()
    okButton.value?.focus()
  },
)
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Escape') dialog.current?.resolve(false)
}
</script>

<template>
  <div v-if="dialog.current" class="lt-modal-backdrop" @click.self="dialog.current.resolve(false)" @keydown="onKey">
    <div class="lt-modal" role="alertdialog" aria-modal="true" :aria-label="dialog.current.title">
      <h3>{{ dialog.current.title }}</h3>
      <p>{{ dialog.current.message }}</p>
      <label v-if="dialog.current.select" class="lt-field">
        <span>{{ dialog.current.select.label }}</span>
        <select v-model="dialog.current.select.value" class="cms-input">
          <option v-for="o in dialog.current.select.options" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </label>
      <footer>
        <button type="button" class="cms-button cms-button--ghost" data-action="dialog-cancel" @click="dialog.current.resolve(false)">Huỷ</button>
        <button
          ref="okButton"
          type="button"
          :class="['cms-button', dialog.current.danger ? 'cms-button--danger-solid' : 'cms-button--primary']"
          data-action="dialog-ok"
          @click="dialog.current.resolve(true)"
        >
          {{ dialog.current.confirmLabel }}
        </button>
      </footer>
    </div>
  </div>
  <div class="lt-toasts" aria-live="polite">
    <div v-for="t in toasts.items" :key="t.id" :class="['lt-toast', `lt-toast--${t.kind}`]">{{ t.text }}</div>
  </div>
</template>
