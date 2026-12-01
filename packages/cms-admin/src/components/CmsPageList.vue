<script setup lang="ts">
import { pickText, type CmsPageStatus, type CmsPageSummaryDto, type CmsRegistryDto } from '@mini-cms/contracts'
import { computed, onMounted, ref, watch } from 'vue'
import type { Paged } from '../api/cms-admin-api'
import { useCmsAdmin } from '../plugin'
import CmsErrorBox from './CmsErrorBox.vue'

const props = withDefaults(defineProps<{ pageSize?: number }>(), { pageSize: 20 })
const emit = defineEmits<{ open: [pageId: string] }>()
const { api, t, uiLocale, confirm, loadRegistry } = useCmsAdmin()

const registry = ref<CmsRegistryDto | null>(null)
const result = ref<Paged<CmsPageSummaryDto> | null>(null)
const loading = ref(false)
const error = ref<unknown>(null)
const search = ref('')
const appliedSearch = ref('')
const status = ref<CmsPageStatus | ''>('')
const page = ref(1)
const showCreate = ref(false)
const newPage = ref({ title: '', slug: '' })

const isDynamic = computed(() => registry.value?.pageMode !== 'fixed')

const load = async () => {
  loading.value = true
  error.value = null
  try {
    result.value = await api.listPages({
      page: page.value,
      limit: props.pageSize,
      ...(appliedSearch.value ? { search: appliedSearch.value } : {}),
      ...(status.value ? { status: status.value } : {}),
    })
  } catch (e) {
    error.value = e
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  try {
    registry.value = await loadRegistry()
  } catch (e) {
    error.value = e
  }
  await load()
})
watch(status, () => {
  page.value = 1
  void load()
})

const applySearch = () => {
  appliedSearch.value = search.value.trim()
  page.value = 1
  void load()
}
const goTo = (target: number) => {
  page.value = target
  void load()
}

const create = async () => {
  error.value = null
  try {
    const created = await api.createPage({ title: newPage.value.title, ...(newPage.value.slug ? { slug: newPage.value.slug } : {}) })
    showCreate.value = false
    newPage.value = { title: '', slug: '' }
    emit('open', created.id)
  } catch (e) {
    error.value = e
  }
}

const remove = async (item: CmsPageSummaryDto) => {
  if (!(await confirm(t('confirmDelete')))) return
  try {
    await api.deletePage(item.id)
    await load()
  } catch (e) {
    error.value = e
  }
}
const formatDate = (iso: string) => new Date(iso).toLocaleString(uiLocale)
</script>

<template>
  <section class="cms-page-list">
    <header class="cms-toolbar">
      <h2>{{ t('pages') }}</h2>
      <button v-if="isDynamic" type="button" class="cms-button cms-button--primary" data-action="create" @click="showCreate = !showCreate">
        + {{ t('createPage') }}
      </button>
    </header>

    <form v-if="showCreate && isDynamic" class="cms-page-create cms-form" @submit.prevent="create">
      <input v-model="newPage.title" class="cms-input" name="title" :placeholder="t('title')" required maxlength="450" />
      <input v-model="newPage.slug" class="cms-input" name="slug" :placeholder="t('slugHint')" pattern="[a-z0-9]+(-[a-z0-9]+)*" />
      <button type="submit" class="cms-button cms-button--primary">{{ t('save') }}</button>
    </form>

    <form class="cms-page-list__filters cms-toolbar" @submit.prevent="applySearch">
      <input v-model="search" class="cms-input" type="search" :placeholder="t('search')" />
      <select v-model="status" class="cms-input" name="status">
        <option value="">{{ t('allStatuses') }}</option>
        <option v-for="s in ['draft', 'published', 'archived']" :key="s" :value="s">{{ t(`status_${s}`) }}</option>
      </select>
    </form>

    <CmsErrorBox :error="error" />
    <p v-if="loading" class="cms-muted">{{ t('loading') }}</p>

    <table v-if="result" class="cms-table">
      <thead>
        <tr>
          <th>{{ t('title') }}</th>
          <th>Slug</th>
          <th>{{ t('status') }}</th>
          <th>{{ t('blocks') }}</th>
          <th>{{ t('updatedAt') }}</th>
          <th>{{ t('actions') }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in result.items" :key="item.id">
          <td>{{ pickText(item.title, uiLocale) }}</td>
          <td><code>{{ item.slug }}</code></td>
          <td><span :class="['cms-status', `cms-status--${item.status}`]">{{ t(`status_${item.status}`) }}</span></td>
          <td>{{ item.blockCount }}</td>
          <td>{{ formatDate(item.updatedAt) }}</td>
          <td class="cms-table__actions">
            <button type="button" class="cms-button cms-button--secondary" data-action="open" @click="emit('open', item.id)">{{ t('open') }}</button>
            <button v-if="isDynamic" type="button" class="cms-button cms-button--danger" data-action="delete" @click="remove(item)">{{ t('delete') }}</button>
          </td>
        </tr>
        <tr v-if="!result.items.length">
          <td colspan="6" class="cms-muted">{{ t('empty') }}</td>
        </tr>
      </tbody>
    </table>

    <nav v-if="result && result.pagination.totalPages > 1" class="cms-pagination">
      <button type="button" class="cms-button cms-button--ghost" :disabled="!result.pagination.hasPrevPage" @click="goTo(page - 1)">{{ t('prev') }}</button>
      <span>{{ result.pagination.page }} / {{ result.pagination.totalPages }}</span>
      <button type="button" class="cms-button cms-button--ghost" :disabled="!result.pagination.hasNextPage" @click="goTo(page + 1)">{{ t('next') }}</button>
    </nav>
  </section>
</template>
