<script setup lang="ts">
import { CmsRichText } from '@mini-cms/sdk/vue'
import { blockProps, useBlock } from './useBlock'

const props = defineProps(blockProps)
const { first, all, text } = useBlock(props)
const title = first('hero_title') as { line1: unknown; highlight: unknown; line2: unknown } | undefined
</script>

<template>
  <section class="pg-hero">
    <h1 v-if="title">{{ text(title.line1) }} <em>{{ text(title.highlight) }}</em> {{ text(title.line2) }}</h1>
    <h1 v-for="(h, i) in all('heading')" :key="`h${i}`">{{ text(h.text) }}</h1>
    <CmsRichText v-for="(r, i) in all('rich_text')" :key="`r${i}`" :html="text(r.html)" />
    <img v-for="(img, i) in all('image')" :key="`i${i}`" class="pg-hero__img" :src="String(img.url)" :alt="text(img.alt)" />
    <p class="pg-hero__ctas">
      <a v-for="(c, i) in all('cta_button')" :key="`c${i}`" class="pg-cta" :href="String(c.href)">{{ text(c.label) }}</a>
    </p>
  </section>
</template>
