<script setup lang="ts">
import type { CmsAuditLogDto } from '@mini-cms/contracts'
import { onMounted, ref } from 'vue'
import type { Paged } from '../api/cms-admin-api'
import { useCmsAdmin } from '../plugin'
import CmsErrorBox from './CmsErrorBox.vue'
import CmsIcon from './CmsIcon.vue'

const props = defineProps<{ pageId: string }>()
const { api, t, uiLocale } = useCmsAdmin()
const result = ref<Paged<CmsAuditLogDto> | null>(null)
const error = ref<unknown>(null)
const page = ref(1)
const loading = ref(false)

const load = async () => {
  loading.value = true
  error.value = null
  try {
    result.value = await api.auditLogs(props.pageId, { page: page.value, limit: 20 })
  } catch (e) {
    error.value = e
  } finally {
    loading.value = false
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
    <header class="cms-audit__header">
      <h3>{{ t('history') }}</h3>
      <button type="button" class="cms-button cms-button--ghost" :disabled="loading" @click="load">
        <CmsIcon name="refresh" :size="13" />
        <span>{{ t('refresh') }}</span>
      </button>
    </header>
    <CmsErrorBox :error="error" />
    <p v-if="loading && !result" class="cms-muted" style="margin: 0">{{ t('loading') }}</p>
    <ul v-if="result" class="cms-audit__list">
      <li v-for="log in result.items" :key="log.id" class="cms-audit__item">
        <div class="cms-audit__item-top">
          <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap">
            <span class="cms-badge cms-badge--primary">{{ log.action }}</span>
            <strong>{{ log.entityType }}</strong>
            <span class="cms-muted">{{ t('by') }} {{ log.actorName ?? log.actorId }}</span>
          </div>
          <time class="cms-muted" :datetime="log.createdAt">{{ new Date(log.createdAt).toLocaleString(uiLocale) }}</time>
        </div>
        <details v-if="log.diff">
          <summary style="cursor: pointer; color: var(--cms-color-primary-strong)">{{ t('showDiff') }}</summary>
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
