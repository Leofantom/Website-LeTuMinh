<script setup lang="ts">
import { CmsPageEditor } from '@mini-cms/admin'
import { useRouter } from 'vue-router'
import { SITE_URL } from '../session'

defineProps<{ id: string }>()
const router = useRouter()

const openPreview = ({ slug, token }: { slug: string; token: string }) => {
  if (slug === 'trang-chu') window.open(`${SITE_URL}/?preview=${encodeURIComponent(token)}`, '_blank', 'noopener')
  else window.alert('Hiện mới có giao diện cho trang chủ. Trang này chưa xem trước được.')
}
</script>

<template>
  <CmsPageEditor :key="id" :page-id="id" @back="router.push('/admin/pages')" @preview="openPreview" />
</template>
