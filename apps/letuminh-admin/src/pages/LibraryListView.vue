<script setup lang="ts">
import { CmsIcon, CmsOrderBar, useSortable } from '@mini-cms/admin'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { errorText, KIND, library, showDate, showTime, type Category, type EntrySummary, type Kind, type Status } from '../library/api'
import { SITE_URL } from '../session'
import { confirmAction, toast } from '../ui'

const props = defineProps<{ kind: Kind }>()
const route = useRoute()
const router = useRouter()
const k = computed(() => KIND[props.kind])

const categories = ref<Category[]>([])
const items = ref<EntrySummary[]>([])
const loading = ref(true)
const busy = ref(false)
const error = ref('')

const category = ref(typeof route.query.chuyenmuc === 'string' ? route.query.chuyenmuc : '')
const status = ref<Status | ''>('')
const q = ref('')

const load = async () => {
  loading.value = true
  error.value = ''
  try {
    const [cats, list] = await Promise.all([
      library.categories(props.kind),
      library.list(props.kind, { category: category.value || undefined, status: status.value || undefined, q: q.value.trim() || undefined, limit: 500 }),
    ])
    categories.value = cats
    items.value = list.items
    sortable.reset()
  } catch (e) {
    error.value = errorText(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)

let timer: ReturnType<typeof setTimeout> | undefined
watch(q, () => {
  clearTimeout(timer)
  timer = setTimeout(load, 300)
})
watch([category, status], () => {
  void router.replace({ query: category.value ? { chuyenmuc: category.value } : {} })
  void load()
})

/** Songs share one order; poems and articles are ordered inside their category. */
const canSort = computed(() => !q.value.trim() && !status.value && (props.kind === 'song' ? !category.value : Boolean(category.value)))
const sortable = useSortable(() => items.value, (e) => e.id)
const rows = computed(() => (canSort.value ? sortable.items.value : items.value))

const saveOrder = async () => {
  busy.value = true
  try {
    await library.reorder(props.kind, sortable.items.value.map((e) => e.id))
    items.value = sortable.items.value
    sortable.reset()
    toast('Đã lưu thứ tự. Website đã cập nhật.')
  } catch (e) {
    toast(errorText(e), 'error')
  } finally {
    busy.value = false
  }
}

const catSlug = (id: string) => categories.value.find((c) => c.id === id)?.slug ?? ''
const siteUrl = (e: EntrySummary) =>
  props.kind === 'poem' ? `${SITE_URL}/tho/${catSlug(e.categoryId)}#${e.slug}` : props.kind === 'article' ? `${SITE_URL}/bai-viet/${catSlug(e.categoryId)}/${e.slug}` : `${SITE_URL}/nhac/${e.slug}`
const hiddenCategory = (e: EntrySummary) => categories.value.find((c) => c.id === e.categoryId)?.isVisible === false

const setStatus = async (e: EntrySummary) => {
  const publish = e.status !== 'published'
  const ok = await confirmAction(
    publish ? `Đăng “${e.title}” lên website?` : `Gỡ “${e.title}” khỏi website? Bài sẽ chuyển thành bản nháp, không bị xoá.`,
    { title: publish ? 'Đăng bài' : 'Gỡ bài', confirmLabel: publish ? 'Đăng' : 'Gỡ khỏi website', danger: !publish },
  )
  if (!ok) return
  try {
    const updated = await (publish ? library.publish(e.id) : library.unpublish(e.id))
    e.status = updated.status
    toast(publish ? 'Đã đăng lên website.' : 'Đã gỡ khỏi website.')
  } catch (err) {
    toast(errorText(err), 'error')
  }
}

const remove = async (e: EntrySummary) => {
  const ok = await confirmAction(`Xoá vĩnh viễn “${e.title}”? Không thể khôi phục sau khi xoá.`, { title: `Xoá ${k.value.one}`, confirmLabel: 'Xoá', danger: true })
  if (!ok) return
  try {
    await library.remove(e.id)
    items.value = items.value.filter((x) => x.id !== e.id)
    toast('Đã xoá.')
  } catch (err) {
    toast(errorText(err), 'error')
  }
}

const info = (e: EntrySummary) => {
  if (props.kind === 'song') return [e.original ? `Bản gốc: ${e.original}` : '', e.verses ? `${e.verses} lời` : 'Chưa có lời'].filter(Boolean).join(' · ')
  if (props.kind === 'article') return [showDate(e.date), e.excerptOnly ? 'Trích báo' : ''].filter(Boolean).join(' · ')
  return showDate(e.date)
}
const total = computed(() => categories.value.reduce((n, c) => n + c.total, 0))
</script>

<template>
  <section class="lt-page">
    <header class="lt-head">
      <div>
        <h1>{{ k.many }}</h1>
        <p class="cms-muted">{{ total }} {{ k.one }} trong {{ categories.length }} {{ k.categories.toLowerCase() }}.</p>
      </div>
      <div class="lt-actions">
        <RouterLink :to="`/admin/chuyen-muc?loai=${k.path}`" class="cms-button cms-button--secondary">{{ k.categories }}</RouterLink>
        <RouterLink :to="{ path: `/admin/${k.path}/moi`, query: category ? { chuyenmuc: category } : {} }" class="cms-button cms-button--primary">
          <CmsIcon name="plus" :size="14" /><span>Thêm {{ k.one }}</span>
        </RouterLink>
      </div>
    </header>

    <div class="lt-filters">
      <div class="lt-chips" role="tablist">
        <button type="button" :class="['lt-chip', { 'lt-chip--on': !category }]" @click="category = ''">Tất cả</button>
        <button v-for="c in categories" :key="c.id" type="button" :class="['lt-chip', { 'lt-chip--on': category === c.id }]" @click="category = c.id">
          {{ c.title }} <small>{{ c.total }}</small>
        </button>
      </div>
      <div class="lt-filters__right">
        <select v-model="status" class="cms-input" aria-label="Lọc theo trạng thái">
          <option value="">Mọi trạng thái</option>
          <option value="published">Đã đăng</option>
          <option value="draft">Nháp</option>
        </select>
        <input v-model="q" class="cms-input" type="search" :placeholder="`Tìm ${k.one}…`" aria-label="Tìm kiếm" />
      </div>
    </div>

    <p v-if="!canSort && !loading && rows.length > 1" class="lt-hint">
      {{ kind === 'song' ? 'Muốn đổi thứ tự bài hát: chọn “Tất cả” và bỏ lọc' : `Muốn đổi thứ tự: chọn một ${k.category.toLowerCase()} ở trên (bỏ lọc trạng thái và tìm kiếm)` }},
      rồi kéo biểu tượng <CmsIcon name="grip" :size="13" class="lt-inline-icon" /> ở đầu dòng.
    </p>
    <p v-if="error" class="cms-error">{{ error }}</p>

    <div class="lt-card lt-card--flush">
      <table class="cms-table lt-table">
        <thead>
          <tr>
            <th v-if="canSort" style="width: 40px"></th>
            <th v-if="kind === 'article'" style="width: 76px">Ảnh</th>
            <th>Tên</th>
            <th v-if="!category" style="width: 180px">{{ k.category }}</th>
            <th style="width: 190px">{{ kind === 'song' ? 'Bản nhạc' : 'Thông tin' }}</th>
            <th style="width: 110px">Trạng thái</th>
            <th style="width: 140px">Sửa lúc</th>
            <th style="width: 150px"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in rows" :key="e.id" v-bind="canSort ? sortable.rowProps(e) : {}">
            <td v-if="canSort"><button v-bind="sortable.handleProps(e)"><CmsIcon name="grip" :size="15" /></button></td>
            <td v-if="kind === 'article'">
              <img v-if="e.coverUrl" :src="e.coverUrl" alt="" class="lt-thumb" loading="lazy" />
              <span v-else class="lt-thumb lt-thumb--none">{{ e.title.slice(0, 1) }}</span>
            </td>
            <td>
              <RouterLink :to="`/admin/${k.path}/${e.id}`" class="lt-title-link">{{ e.title }}</RouterLink>
              <div class="lt-sub">/{{ e.slug }}</div>
            </td>
            <td v-if="!category" class="cms-muted">
              {{ e.categoryTitle }}
              <span v-if="hiddenCategory(e)" class="lt-tag" title="Chuyên mục đang ẩn trên website">đang ẩn</span>
            </td>
            <td class="cms-muted">
              <template v-if="kind === 'song'">
                <span :class="['lt-tag', e.hasScore ? 'lt-tag--ok' : 'lt-tag--warn']">{{ e.hasScore ? 'Có bản nhạc' : 'Chưa có bản nhạc' }}</span>
                <span v-if="e.hasVideo" class="lt-tag">Video</span>
                <div class="lt-sub">{{ info(e) }}</div>
              </template>
              <template v-else>{{ info(e) }}</template>
            </td>
            <td>
              <span :class="['cms-status', e.status === 'published' ? 'cms-status--published' : 'cms-status--draft']">{{ e.status === 'published' ? 'Đã đăng' : 'Nháp' }}</span>
            </td>
            <td class="cms-muted">{{ showTime(e.updatedAt) }}</td>
            <td>
              <div class="lt-row-actions">
                <RouterLink :to="`/admin/${k.path}/${e.id}`" class="cms-button cms-button--ghost cms-button--icon" title="Sửa" aria-label="Sửa"><CmsIcon name="edit" :size="15" /></RouterLink>
                <a
                  v-if="e.status === 'published'"
                  :href="siteUrl(e)"
                  target="_blank"
                  rel="noopener"
                  class="cms-button cms-button--ghost cms-button--icon"
                  title="Xem trên website"
                  aria-label="Xem trên website"
                  ><CmsIcon name="globe" :size="15"
                /></a>
                <button
                  type="button"
                  class="cms-button cms-button--ghost cms-button--icon"
                  :title="e.status === 'published' ? 'Gỡ khỏi website' : 'Đăng lên website'"
                  :aria-label="e.status === 'published' ? 'Gỡ khỏi website' : 'Đăng lên website'"
                  @click="setStatus(e)"
                >
                  <CmsIcon :name="e.status === 'published' ? 'eye-off' : 'check'" :size="15" />
                </button>
                <button type="button" class="cms-button cms-button--danger cms-button--icon" title="Xoá" aria-label="Xoá" @click="remove(e)"><CmsIcon name="delete" :size="15" /></button>
              </div>
            </td>
          </tr>
          <tr v-if="!rows.length && !loading">
            <td colspan="8" class="cms-muted lt-empty">{{ q || status ? 'Không có bài nào khớp bộ lọc.' : `Chưa có ${k.one} nào.` }}</td>
          </tr>
          <tr v-if="loading && !rows.length">
            <td colspan="8" class="cms-muted lt-empty">Đang tải…</td>
          </tr>
        </tbody>
      </table>
    </div>
    <CmsOrderBar v-if="canSort && sortable.dirty.value" :busy="busy" @save="saveOrder" @cancel="sortable.reset()" />
  </section>
</template>
