<script setup lang="ts">
import { CmsRichText } from '@mini-cms/sdk/vue'
import { blockProps, useBlock } from './useBlock'

const props = defineProps(blockProps)
const { all, text } = useBlock(props)
</script>

<template>
  <section class="pg-section">
    <h2>{{ text(block.label) }}</h2>
    <details v-for="(item, i) in all('faq_item')" :key="i" class="pg-faq">
      <summary>{{ text(item.question) }}</summary>
      <CmsRichText :html="text(item.answer)" />
    </details>
  </section>
</template>
