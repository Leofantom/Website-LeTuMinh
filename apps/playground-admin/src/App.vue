<script setup lang="ts">
import { CmsIcon, useCmsAdmin } from '@mini-cms/admin'
import { pickText, type CmsPageSummaryDto } from '@mini-cms/contracts'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const { api, uiLocale } = useCmsAdmin()

const collapsed = ref(false)
const navPages = ref<CmsPageSummaryDto[]>([])

const isPublicRoute = computed(() => Boolean(route.meta.public))
const pageTitle = computed(() => (route.meta.title as string | undefined) ?? 'Mini CMS')

const loadNavPages = async () => {
  if (isPublicRoute.value) return
  try {
    const res = await api.listPages({ page: 1, limit: 50 })
    navPages.value = res.items
  } catch {
    navPages.value = []
  }
}

onMounted(loadNavPages)
watch(() => route.fullPath, loadNavPages)
</script>

<template>
  <div v-if="isPublicRoute" class="pg-public-shell">
    <header class="pg-public-topbar">
      <strong>Mini CMS · Public Preview</strong>
      <RouterLink to="/admin/pages" class="pg-public-back">← Quay lại quản trị</RouterLink>
    </header>
    <main class="pg-public-main"><RouterView /></main>
  </div>

  <div v-else :class="['pg-shell', { 'pg-shell--collapsed': collapsed }]">
    <aside class="pg-sidebar">
      <div class="pg-sidebar__brand">
        <span class="pg-brand-mark">M</span>
        <div v-if="!collapsed" class="pg-brand-text">
          <strong>Mini CMS</strong>
          <span>Musica Design</span>
        </div>
      </div>

      <nav class="pg-sidebar__nav">
        <div class="pg-nav-group">
          <div v-if="!collapsed" class="pg-nav-group__label">Quản lý trang</div>
          <RouterLink to="/admin/pages" class="pg-nav-item" active-class="pg-nav-item--active">
            <CmsIcon name="sliders" :size="16" />
            <span v-if="!collapsed">Tất cả trang</span>
          </RouterLink>
          <RouterLink
            v-for="p in navPages"
            :key="p.id"
            :to="`/admin/pages/${p.id}`"
            class="pg-nav-item"
            active-class="pg-nav-item--active"
          >
            <CmsIcon name="edit" :size="15" />
            <span v-if="!collapsed">{{ pickText(p.title, uiLocale) || p.slug }}</span>
          </RouterLink>
        </div>

        <div class="pg-nav-group">
          <div v-if="!collapsed" class="pg-nav-group__label">Công cụ SEO &amp; Xem thử</div>
          <RouterLink to="/admin/seo-checker" class="pg-nav-item" active-class="pg-nav-item--active">
            <CmsIcon name="search" :size="16" />
            <span v-if="!collapsed">Kiểm tra SEO</span>
          </RouterLink>
          <RouterLink to="/p/trang-chu" class="pg-nav-item">
            <CmsIcon name="globe" :size="16" />
            <span v-if="!collapsed">Xem trang chủ</span>
          </RouterLink>
        </div>
      </nav>

      <div class="pg-sidebar__footer">
        <button type="button" class="pg-collapse-btn" :title="collapsed ? 'Mở rộng' : 'Thu gọn'" @click="collapsed = !collapsed">
          <CmsIcon :name="collapsed ? 'chevron-right' : 'arrow-left'" :size="15" />
          <span v-if="!collapsed">Thu gọn menu</span>
        </button>
      </div>
    </aside>

    <div class="pg-workspace">
      <header class="pg-topbar">
        <div class="pg-topbar__left">
          <span class="pg-breadcrumb-muted">CMS</span>
          <span class="pg-breadcrumb-sep">/</span>
          <strong class="pg-topbar__title">{{ pageTitle }}</strong>
        </div>
        <span class="pg-demo-pill">Playground · Demo Actor</span>
      </header>
      <main class="pg-content">
        <RouterView />
      </main>
    </div>
  </div>
</template>
