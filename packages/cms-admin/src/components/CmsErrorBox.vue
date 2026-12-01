<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ error: unknown }>()
const message = computed(() => (props.error instanceof Error ? props.error.message : props.error ? String(props.error) : ''))
const details = computed(() => {
  const d = (props.error as { details?: unknown } | null)?.details
  return Array.isArray(d) ? d.map(String) : []
})
</script>

<template>
  <div v-if="error" class="cms-error" role="alert">
    <p>{{ message }}</p>
    <ul v-if="details.length">
      <li v-for="d in details" :key="d">{{ d }}</li>
    </ul>
  </div>
</template>
