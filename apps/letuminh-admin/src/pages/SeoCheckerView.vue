<script setup lang="ts">
import { CmsSeoChecker } from '@mini-cms/admin'
import { SITE_URL } from '../session'
</script>

<template>
  <CmsSeoChecker :preview-base-url="`${SITE_URL}/`" />
</template>
