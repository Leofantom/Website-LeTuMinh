<script setup lang="ts">
import { blockProps, useBlock } from './useBlock'

const props = defineProps(blockProps)
const { all, text } = useBlock(props)
</script>

<template>
  <section class="pg-section">
    <h2>{{ text(block.label) }}</h2>
    <div class="pg-cards">
      <blockquote v-for="(item, i) in all('testimonial')" :key="i" class="pg-card">
        <img v-if="item.avatarUrl" :src="String(item.avatarUrl)" alt="" class="pg-avatar" />
        <p>“{{ text(item.quote) }}”</p>
        <footer>{{ item.author }} · {{ '★'.repeat(Number(item.rating)) }}</footer>
      </blockquote>
    </div>
  </section>
</template>
