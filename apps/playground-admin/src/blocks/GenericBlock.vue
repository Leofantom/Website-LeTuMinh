<script setup lang="ts">
import { CmsRichText } from '@mini-cms/sdk/vue'
import { blockProps, useBlock } from './useBlock'

/** Fallback for block types without a dedicated component: renders heading/rich text/image/button. */
const props = defineProps(blockProps)
const { text } = useBlock(props)
</script>

<template>
  <section class="pg-section">
    <template v-for="(c, i) in block.contents" :key="i">
      <h2 v-if="c.contentType === 'heading'">{{ text(c.content.text) }}</h2>
      <CmsRichText v-else-if="c.contentType === 'rich_text'" :html="text(c.content.html)" />
      <img v-else-if="c.contentType === 'image'" :src="String(c.content.url)" :alt="text(c.content.alt)" class="pg-hero__img" />
      <a v-else-if="c.contentType === 'cta_button'" class="pg-cta" :href="String(c.content.href)">{{ text(c.content.label) }}</a>
      <p v-else-if="c.contentType === 'section_intro'"><strong>{{ text(c.content.title) }}</strong> — {{ text(c.content.description) }}</p>
    </template>
  </section>
</template>
