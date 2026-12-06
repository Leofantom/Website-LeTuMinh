<script setup lang="ts">
import { onMounted, ref } from 'vue'
import BackupCard from '../components/BackupCard.vue'
import { errorText, KIND, library, showTime, type EntrySummary, type Kind } from '../library/api'
import { SITE_URL } from '../session'

const KINDS: Kind[] = ['poem', 'article', 'song']
const counts = ref<Record<Kind, { published: number; draft: number; categories: number }> | null>(null)
const recent = ref<EntrySummary[]>([])
const error = ref('')

onMounted(async () => {
  try {
    const res = await library.overview()
    counts.value = res.counts
    recent.value = res.recent
  } catch (e) {
    error.value = errorText(e)
  }
})
</script>

<template>
  <section class="lt-page">
    <header class="lt-head">
      <div>
        <h1>Tổng quan</h1>
        <p class="cms-muted">Nội dung đang có trên website và các bài sửa gần đây.</p>
      </div>
      <a class="cms-button cms-button--secondary" :href="SITE_URL" target="_blank" rel="noopener">Xem website ↗</a>
    </header>

    <p v-if="error" class="cms-error">{{ error }}</p>

    <div class="lt-stats">
      <RouterLink to="/admin/trang-chu" class="lt-stat">
        <span class="lt-stat__label">Trang chủ</span>
        <strong class="lt-stat__value">Biên tập</strong>
        <span class="cms-muted">Ảnh, tiểu sử, tin tức, liên hệ…</span>
      </RouterLink>
      <RouterLink v-for="k in KINDS" :key="k" :to="`/admin/${KIND[k].path}`" class="lt-stat">
        <span class="lt-stat__label">{{ KIND[k].many }}</span>
        <strong class="lt-stat__value">{{ counts?.[k].published ?? '–' }} <small>đã đăng</small></strong>
        <span class="cms-muted">
          {{ counts ? `${counts[k].draft} bản nháp · ${counts[k].categories} ${KIND[k].category.toLowerCase()}` : '…' }}
        </span>
      </RouterLink>
    </div>

    <div class="lt-card">
      <div class="lt-card__head">
        <h2>Sửa gần đây</h2>
        <div class="lt-actions">
          <RouterLink v-for="k in KINDS" :key="k" :to="`/admin/${KIND[k].path}/moi`" class="cms-button cms-button--ghost">+ {{ KIND[k].one }}</RouterLink>
        </div>
      </div>
      <table class="cms-table lt-table">
        <thead>
          <tr>
            <th>Tên</th>
            <th style="width: 120px">Loại</th>
            <th style="width: 200px">Chuyên mục</th>
            <th style="width: 120px">Trạng thái</th>
            <th style="width: 150px">Sửa lúc</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in recent" :key="e.id">
            <td>
              <RouterLink :to="`/admin/${KIND[e.kind].path}/${e.id}`" class="lt-title-link">{{ e.title }}</RouterLink>
            </td>
            <td>{{ KIND[e.kind].many }}</td>
            <td class="cms-muted">{{ e.categoryTitle }}</td>
            <td>
              <span :class="['cms-status', e.status === 'published' ? 'cms-status--published' : 'cms-status--draft']">
                {{ e.status === 'published' ? 'Đã đăng' : 'Nháp' }}
              </span>
            </td>
            <td class="cms-muted">{{ showTime(e.updatedAt) }}</td>
          </tr>
          <tr v-if="!recent.length && !error">
            <td colspan="5" class="cms-muted lt-empty">Chưa có bài nào.</td>
          </tr>
        </tbody>
      </table>
    </div>

    <BackupCard />
  </section>
</template>
