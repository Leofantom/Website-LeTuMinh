<script setup lang="ts">
import { blockProps, useBlock } from './useBlock'

const props = defineProps(blockProps)
const { first, all, text } = useBlock(props)
const heading = first('heading')
</script>

<template>
  <section class="pg-section">
    <h2 v-if="heading">{{ text(heading.text) }}</h2>
    <div class="pg-cards">
      <div v-for="(card, i) in all('step_card')" :key="i" class="pg-card">
        <span class="pg-icon">{{ card.icon ?? '•' }}</span>
        <h3>{{ text(card.title) }}</h3>
        <p>{{ text(card.description) }}</p>
      </div>
    </div>
  </section>
</template>
