<script setup lang="ts">
import { CmsIcon, useCmsAdmin } from '@mini-cms/admin'
import { pickText, type CmsPageSummaryDto } from '@mini-cms/contracts'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import LoginForm from './LoginForm.vue'
import { authenticated, checkSession, logout, SITE_URL } from './session'

const route = useRoute()
const { api, uiLocale } = useCmsAdmin()

const collapsed = ref(false)
const navPages = ref<CmsPageSummaryDto[]>([])

const pageTitle = computed(() => (route.meta.title as string | undefined) ?? 'Quản trị')

const loadNavPages = async () => {
  if (!authenticated.value) return
  try {
    const res = await api.listPages({ page: 1, limit: 50 })
    navPages.value = res.items
  } catch {
    navPages.value = []
  }
}

onMounted(() => checkSession().catch(() => (authenticated.value = false)))
watch([() => route.fullPath, authenticated], loadNavPages)
</script>

<template>
  <LoginForm v-if="authenticated === false" />
  <div v-else-if="authenticated" :class="['pg-shell', { 'pg-shell--collapsed': collapsed }]">
    <aside class="pg-sidebar">
      <div class="pg-sidebar__brand">
        <span class="pg-brand-mark">L</span>
        <div v-if="!collapsed" class="pg-brand-text">
          <strong>Lê Tự Minh</strong>
          <span>Quản trị nội dung</span>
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
          <a :href="SITE_URL" target="_blank" rel="noopener" class="pg-nav-item">
            <CmsIcon name="globe" :size="16" />
            <span v-if="!collapsed">Xem website</span>
          </a>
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
        <button type="button" class="cms-button cms-button--ghost" @click="logout">Đăng xuất</button>
      </header>
      <main class="pg-content">
        <RouterView />
      </main>
    </div>
  </div>
</template>
