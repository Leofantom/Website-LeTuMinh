<script setup lang="ts">
withDefaults(defineProps<{ busy?: boolean; message?: string }>(), { busy: false, message: 'Thứ tự đã thay đổi nhưng chưa lưu.' })
const emit = defineEmits<{ save: []; cancel: [] }>()
</script>

<template>
  <div class="cms-order-bar" role="status">
    <span>{{ message }}</span>
    <span class="cms-toolbar__spacer" />
    <button type="button" class="cms-button cms-button--ghost" data-action="order-cancel" :disabled="busy" @click="emit('cancel')">Huỷ</button>
    <button type="button" class="cms-button cms-button--primary" data-action="order-save" :disabled="busy" @click="emit('save')">Lưu thứ tự</button>
  </div>
</template>
