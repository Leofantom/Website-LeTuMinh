<script setup lang="ts">
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <div class="cms-dialog-backdrop" @click.self="emit('close')" @keydown.esc="emit('close')">
    <div class="cms-dialog" role="dialog" aria-modal="true" :aria-label="title">
      <header class="cms-dialog__header">
        <h3>{{ title }}</h3>
        <button type="button" class="cms-button cms-button--ghost" aria-label="Đóng" @click="emit('close')">×</button>
      </header>
      <div class="cms-dialog__body"><slot /></div>
    </div>
  </div>
</template>
