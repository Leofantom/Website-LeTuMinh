<script setup lang="ts">
import { CmsPageEditor } from '@mini-cms/admin'
import { useRouter } from 'vue-router'

defineProps<{ id: string }>()
const router = useRouter()

const openPreview = (info: { slug: string; token: string }) => {
  window.open(router.resolve({ path: `/p/${info.slug}`, query: { preview: info.token } }).href, '_blank', 'noopener')
}
</script>

<template>
  <CmsPageEditor :key="id" :page-id="id" @back="router.push('/admin/pages')" @preview="openPreview" />
</template>
