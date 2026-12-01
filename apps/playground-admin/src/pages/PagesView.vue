<script setup lang="ts">
import { CmsPageList } from '@mini-cms/admin'
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <CmsPageList @open="(id: string) => router.push(`/admin/pages/${id}`)" />
</template>
