<script setup lang="ts">
import { ref } from 'vue'
import { apiFetch } from '../session'
import { confirmAction, toast } from '../ui'

/** Below the request size limit common on hosting proxies. */
const PART_SIZE = 900 * 1024

const input = ref<HTMLInputElement | null>(null)
const progress = ref<string | null>(null)

const failure = async (res: Response) => {
  const body = (await res.json().catch(() => null)) as { message?: string } | null
  return body?.message ?? `Lỗi máy chủ (${res.status})`
}

const restore = async (file: File) => {
  const ok = await confirmAction(
    `Toàn bộ trang chủ, thơ, bài viết, nhạc và chuyên mục hiện có sẽ bị thay bằng nội dung trong "${file.name}". Không hoàn tác được.`,
    { title: 'Khôi phục từ bản sao lưu', confirmLabel: 'Thay toàn bộ', danger: true },
  )
  if (!ok) return
  const id = crypto.randomUUID()
  const parts = Math.max(1, Math.ceil(file.size / PART_SIZE))
  try {
    for (let part = 0; part < parts; part++) {
      progress.value = parts > 1 ? `Đang tải lên ${Math.round((part / parts) * 100)}%…` : 'Đang tải lên…'
      if (part === parts - 1) progress.value = 'Đang khôi phục…'
      const res = await apiFetch(`/api/backup/restore?id=${id}&part=${part}&parts=${parts}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: file.slice(part * PART_SIZE, (part + 1) * PART_SIZE),
      })
      if (!res.ok) throw new Error(await failure(res))
      const result = (await res.json()) as { done: boolean; rows?: number; media?: number }
      if (result.done) toast(`Đã khôi phục ${result.rows} dòng dữ liệu và ${result.media} ảnh.`)
    }
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Không khôi phục được.', 'error')
  } finally {
    progress.value = null
  }
}

const onPick = (event: Event) => {
  const el = event.target as HTMLInputElement
  const file = el.files?.[0]
  el.value = ''
  if (file) void restore(file)
}
</script>

<template>
  <div class="lt-card">
    <div class="lt-card__head">
      <h2>Sao lưu dữ liệu</h2>
      <div class="lt-actions">
        <span v-if="progress" class="cms-muted">{{ progress }}</span>
        <a class="cms-button cms-button--secondary" href="/api/backup" download>Tải bản sao lưu</a>
        <button type="button" class="cms-button cms-button--ghost" :disabled="!!progress" @click="input?.click()">Khôi phục từ file…</button>
        <input ref="input" type="file" accept=".gz,application/gzip" hidden @change="onPick" />
      </div>
    </div>
    <p class="cms-muted lt-note">
      Bản sao lưu gồm toàn bộ nội dung và ảnh. Để chuyển website sang máy chủ khác: tải bản sao lưu ở đây, rồi vào trang quản trị bên máy chủ mới chọn "Khôi phục từ file".
    </p>
  </div>
</template>

<style scoped>
.lt-note { margin: 0; }
</style>
