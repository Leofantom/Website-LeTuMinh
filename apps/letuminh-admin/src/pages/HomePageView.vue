<script setup lang="ts">
import { CmsIcon, CmsPageEditor, useCmsAdmin } from '@mini-cms/admin'
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { SITE_URL } from '../session'

const { api } = useCmsAdmin()
const router = useRouter()
const pageId = ref<string | null>(null)
const error = ref('')

onMounted(async () => {
  try {
    const { items } = await api.listPages({ page: 1, limit: 50 })
    pageId.value = (items.find((p) => p.slug === 'trang-chu') ?? items[0])?.id ?? null
    if (!pageId.value) error.value = 'Chưa có trang chủ trong CMS. Chạy lệnh nạp dữ liệu mẫu (db:seed) rồi tải lại trang.'
  } catch (e) {
    error.value = (e as Error).message
  }
})

const openPreview = ({ token }: { token: string }) => window.open(`${SITE_URL}/?preview=${encodeURIComponent(token)}`, '_blank', 'noopener')
</script>

<template>
  <section class="lt-page lt-page--wide">
    <p class="lt-help">
      Mỗi dòng là một mục của trang chủ, theo thứ tự từ trên xuống. Bấm mũi tên ở đầu dòng để xem và sửa các nội dung bên trong mục (ảnh, đoạn chữ, tin…).
      Kéo biểu tượng <CmsIcon name="grip" :size="13" class="lt-inline-icon" /> để đổi thứ tự mục rồi bấm “Lưu thứ tự”. Nút con mắt ẩn/hiện mục trên website. “Xem trước” mở trang chủ với nội dung hiện tại trước khi xuất bản.
    </p>
    <p v-if="error" class="cms-error">{{ error }}</p>
    <CmsPageEditor v-if="pageId" :key="pageId" :page-id="pageId" @back="router.push('/admin')" @preview="openPreview" />
  </section>
</template>
