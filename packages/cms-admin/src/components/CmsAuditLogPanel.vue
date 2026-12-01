<script setup lang="ts">
import type { CmsAuditLogDto } from '@mini-cms/contracts'
import { onMounted, ref } from 'vue'
import type { Paged } from '../api/cms-admin-api'
import { useCmsAdmin } from '../plugin'
import CmsErrorBox from './CmsErrorBox.vue'

const props = defineProps<{ pageId: string }>()
const { api, t, uiLocale } = useCmsAdmin()
const result = ref<Paged<CmsAuditLogDto> | null>(null)
const error = ref<unknown>(null)
const page = ref(1)

const load = async () => {
  try {
    result.value = await api.auditLogs(props.pageId, { page: page.value, limit: 20 })
  } catch (e) {
    error.value = e
  }
}
onMounted(load)
defineExpose({ reload: load })

const goTo = (target: number) => {
  page.value = target
  void load()
}
</script>

<template>
  <section class="cms-audit">
    <h3>{{ t('history') }}</h3>
    <CmsErrorBox :error="error" />
    <ul v-if="result" class="cms-audit__list">
      <li v-for="log in result.items" :key="log.id" class="cms-audit__item">
        <time :datetime="log.createdAt">{{ new Date(log.createdAt).toLocaleString(uiLocale) }}</time>
        <span class="cms-badge">{{ log.action }}</span>
        <span>{{ log.entityType }}</span>
        <span class="cms-muted">{{ t('by') }} {{ log.actorName ?? log.actorId }}</span>
        <details v-if="log.diff">
          <summary>{{ t('showDiff') }}</summary>
          <pre>{{ JSON.stringify(log.diff, null, 2) }}</pre>
        </details>
      </li>
      <li v-if="!result.items.length" class="cms-muted">{{ t('empty') }}</li>
    </ul>
    <nav v-if="result && result.pagination.totalPages > 1" class="cms-pagination">
      <button type="button" class="cms-button cms-button--ghost" :disabled="!result.pagination.hasPrevPage" @click="goTo(page - 1)">{{ t('prev') }}</button>
      <button type="button" class="cms-button cms-button--ghost" :disabled="!result.pagination.hasNextPage" @click="goTo(page + 1)">{{ t('next') }}</button>
    </nav>
  </section>
</template>
