<script setup lang="ts">
import { CmsIcon } from '@mini-cms/admin'
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import DialogHost from './components/DialogHost.vue'
import LoginForm from './LoginForm.vue'
import { authenticated, checkSession, logout, SITE_URL } from './session'

const route = useRoute()
const collapsed = ref(false)
const pageTitle = computed(() => {
  const section = NAV.find((item) => route.params.section && item.to === `/admin/${String(route.params.section)}`)
  if (section) return route.params.id ? `${section.label} · ${route.params.id === 'moi' ? 'Thêm mới' : 'Biên tập'}` : section.label
  return (route.meta.title as string | undefined) ?? 'Quản trị'
})

const NAV: { to: string; label: string; icon: 'sliders' | 'globe' | 'edit' | 'archive'; exact?: boolean }[] = [
  { to: '/admin', label: 'Tổng quan', icon: 'sliders', exact: true },
  { to: '/admin/trang-chu', label: 'Trang chủ', icon: 'globe' },
  { to: '/admin/tho', label: 'Thơ', icon: 'edit' },
  { to: '/admin/bai-viet', label: 'Bài viết', icon: 'edit' },
  { to: '/admin/nhac', label: 'Nhạc', icon: 'edit' },
  { to: '/admin/chuyen-muc', label: 'Chuyên mục', icon: 'archive' },
]
const active = (item: (typeof NAV)[number]) => (item.exact ? route.path === item.to : route.path === item.to || route.path.startsWith(`${item.to}/`))

onMounted(() => checkSession().catch(() => (authenticated.value = false)))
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
          <RouterLink v-for="item in NAV" :key="item.to" :to="item.to" :class="['pg-nav-item', { 'pg-nav-item--active': active(item) }]" :title="collapsed ? item.label : undefined">
            <CmsIcon :name="item.icon" :size="16" />
            <span v-if="!collapsed">{{ item.label }}</span>
          </RouterLink>
        </div>
        <div class="pg-nav-group">
          <a :href="SITE_URL" target="_blank" rel="noopener" class="pg-nav-item" :title="collapsed ? 'Xem website' : undefined">
            <CmsIcon name="eye" :size="16" />
            <span v-if="!collapsed">Xem website ↗</span>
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
          <nav class="lt-mobile-nav">
            <RouterLink v-for="item in NAV" :key="item.to" :to="item.to" :class="{ on: active(item) }">{{ item.label }}</RouterLink>
          </nav>
          <strong class="pg-topbar__title">{{ pageTitle }}</strong>
        </div>
        <button type="button" class="cms-button cms-button--ghost" @click="logout">Đăng xuất</button>
      </header>
      <main class="pg-content">
        <RouterView />
      </main>
    </div>
  </div>
  <DialogHost />
</template>
