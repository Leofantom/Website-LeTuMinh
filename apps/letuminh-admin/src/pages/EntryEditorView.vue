<script setup lang="ts">
import { CmsIcon, CmsImageField } from '@mini-cms/admin'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import { autoExcerpt, slugify } from '../../../letuminh-api/src/library/text'
import RichEditor from '../components/RichEditor.vue'
import SongFields from '../components/SongFields.vue'
import { articleEditor, poemEditor } from '../library/editors'
import { ApiError, errorText, KIND, library, showTime, type Category, type EntryDetail, type EntryInput, type Kind, type Revision, type SongData } from '../library/api'
import { SITE_URL } from '../session'
import { confirmAction, toast } from '../ui'

const props = defineProps<{ kind: Kind; id: string }>()
const route = useRoute()
const router = useRouter()
const k = computed(() => KIND[props.kind])
const isNew = computed(() => props.id === 'moi')

const ARTICLE_DATA = { author: null, sourceName: null, sourceUrl: null, excerpt: null, excerptOnly: false, coverKey: null }
const SONG_DATA: SongData = { original: null, composer: null, credit: 'Lời Việt: Lê Tự Minh', page: null, note: null, video: null, tempo: null, lyrics: { verses: [''], slurMode: 'auto' } }

const categories = ref<Category[]>([])
const entry = ref<EntryDetail | null>(null)
const form = reactive({ title: '', slug: '', categoryId: '', dateText: '', body: '', data: {} as Record<string, unknown> })
/** Song score: the MusicXML as uploaded (lyrics and tempo are applied on save). */
const score = reactive({ base: null as string | null, loaded: false, changed: false })
const saved = ref('')
const loading = ref(true)
const busy = ref(false)
const error = ref('')
const fieldErrors = ref<Record<string, string>>({})
const revisions = ref<Revision[] | null>(null)

// ---------------------------------------------------------------- dates: shown as dd/mm/yyyy, stored as yyyy-mm-dd
const toText = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '')
const toIso = (text: string): string | null | false => {
  const t = text.trim()
  if (!t) return null
  const m = t.match(/^(?:(?:(\d{1,2})[/.-])?(\d{1,2})[/.-])?(\d{4})$/)
  if (!m) return false
  const [, d, mo, y] = m
  if (mo && (Number(mo) < 1 || Number(mo) > 12)) return false
  if (d && (Number(d) < 1 || Number(d) > 31)) return false
  return [y, mo?.padStart(2, '0'), d?.padStart(2, '0')].filter(Boolean).join('-')
}

const snapshot = () => JSON.stringify({ ...form, scoreChanged: score.changed })
const dirty = computed(() => !loading.value && snapshot() !== saved.value)

const fill = (e: EntryDetail | null) => {
  entry.value = e
  form.title = e?.title ?? ''
  form.slug = e?.slug ?? ''
  form.categoryId = e?.categoryId ?? (typeof route.query.chuyenmuc === 'string' ? route.query.chuyenmuc : (categories.value[0]?.id ?? ''))
  // New articles are listed newest first, so they start dated today.
  form.dateText = e ? toText(e.date) : props.kind === 'article' ? new Date().toLocaleDateString('en-GB') : ''
  form.body = e?.body ?? ''
  const defaults = props.kind === 'article' ? ARTICLE_DATA : props.kind === 'song' ? SONG_DATA : {}
  form.data = JSON.parse(JSON.stringify({ ...defaults, ...(e?.data ?? {}) })) as Record<string, unknown>
  if (props.kind === 'song') {
    const lyrics = (form.data as unknown as SongData).lyrics
    if (!lyrics.verses.length) lyrics.verses.push('')
  }
  score.changed = false
  score.loaded = !e?.hasScore
  score.base = null
  saved.value = snapshot()
}

const load = async () => {
  loading.value = true
  error.value = ''
  try {
    categories.value = await library.categories(props.kind)
    fill(isNew.value ? null : await library.get(props.id))
  } catch (e) {
    error.value = errorText(e)
  } finally {
    loading.value = false
    saved.value = snapshot()
  }
}
onMounted(load)
watch(() => props.id, (id, old) => id !== old && !(old === 'moi' && entry.value?.id === id) && load())

// ---------------------------------------------------------------- save, publish, delete
const input = (): EntryInput | null => {
  const date = toIso(form.dateText)
  fieldErrors.value = {}
  if (date === false) {
    fieldErrors.value = { date: 'Ngày không đúng. Nhập dạng ngày/tháng/năm (26/11/2024), tháng/năm (11/2024) hoặc chỉ năm (2024).' }
    return null
  }
  return {
    title: form.title.trim(),
    slug: form.slug.trim(),
    categoryId: form.categoryId,
    date,
    body: form.body,
    data: form.data,
    ...(props.kind === 'song' && score.changed ? { scoreBase: score.base } : {}),
  }
}

const showError = (e: unknown) => {
  if (e instanceof ApiError && e.field) fieldErrors.value = { [e.field.split('.').pop() === 'verses' ? 'lyrics' : e.field.split('.')[0]!]: e.message }
  toast(errorText(e), 'error')
}

const save = async (publish = false) => {
  const body = input()
  if (!body || busy.value) return
  if (publish && !(await confirmAction(`Đăng “${body.title || 'bài này'}” lên website? Người xem sẽ thấy ngay.`, { title: 'Đăng bài', confirmLabel: 'Lưu và đăng' }))) return
  busy.value = true
  try {
    let result: EntryDetail
    if (isNew.value) {
      result = await library.create(props.kind, body, publish)
    } else {
      result = await library.update(props.id, body)
      if (publish && result.status !== 'published') result = await library.publish(result.id)
    }
    const base = score.base
    fill(result)
    if (props.kind === 'song') {
      score.base = result.hasScore ? base : null
      score.loaded = true
    }
    revisions.value = null
    toast(publish ? 'Đã lưu và đăng lên website.' : result.status === 'published' ? 'Đã lưu. Website đã cập nhật.' : 'Đã lưu bản nháp.')
    if (isNew.value) await router.replace(`/admin/${k.value.path}/${result.id}`)
  } catch (e) {
    showError(e)
  } finally {
    busy.value = false
  }
}

const unpublish = async () => {
  if (!entry.value) return
  const ok = await confirmAction(`Gỡ “${entry.value.title}” khỏi website? Bài chuyển thành bản nháp, không bị xoá.`, { title: 'Gỡ bài', confirmLabel: 'Gỡ khỏi website', danger: true })
  if (!ok) return
  try {
    entry.value = await library.unpublish(entry.value.id)
    toast('Đã gỡ khỏi website.')
  } catch (e) {
    showError(e)
  }
}

const remove = async () => {
  if (!entry.value) return
  const ok = await confirmAction(`Xoá vĩnh viễn “${entry.value.title}”? Không thể khôi phục sau khi xoá.`, { title: `Xoá ${k.value.one}`, confirmLabel: 'Xoá', danger: true })
  if (!ok) return
  try {
    await library.remove(entry.value.id)
    saved.value = snapshot()
    toast('Đã xoá.')
    await router.push(`/admin/${k.value.path}`)
  } catch (e) {
    showError(e)
  }
}

// ---------------------------------------------------------------- preview (the site renders the unsaved form)
const preview = () => {
  const body = input()
  if (!body) return
  // Post into a named tab so the editor (and its unsaved changes) stays open here.
  const target = `lt-preview-${entry.value?.id ?? 'moi'}`
  window.open('about:blank', target)
  const f = document.createElement('form')
  f.method = 'POST'
  f.action = `${SITE_URL}/xem-truoc`
  f.target = target
  const field = document.createElement('input')
  field.type = 'hidden'
  field.name = 'payload'
  field.value = JSON.stringify({ kind: props.kind, id: entry.value?.id, entry: body })
  f.appendChild(field)
  document.body.appendChild(f)
  f.submit()
  f.remove()
}

// ---------------------------------------------------------------- revisions
const loadRevisions = async () => {
  if (!entry.value) return
  try {
    revisions.value = await library.revisions(entry.value.id)
  } catch (e) {
    showError(e)
  }
}
const restore = async (r: Revision) => {
  if (!entry.value) return
  const lose = dirty.value ? ' Các thay đổi chưa lưu trên màn hình sẽ mất.' : ''
  const ok = await confirmAction(`Khôi phục nội dung lúc ${showTime(r.createdAt)}?${lose} Bản hiện tại vẫn còn trong lịch sử.`, { title: 'Khôi phục phiên bản', confirmLabel: 'Khôi phục' })
  if (!ok) return
  try {
    fill(await library.restore(entry.value.id, r.id))
    revisions.value = null
    await loadRevisions()
    toast(entry.value?.status === 'published' ? 'Đã khôi phục. Website đã cập nhật.' : 'Đã khôi phục.')
  } catch (e) {
    showError(e)
  }
}

// ---------------------------------------------------------------- unsaved changes
onBeforeRouteLeave(async () => {
  if (!dirty.value) return true
  return confirmAction('Bạn có thay đổi chưa lưu. Rời trang và bỏ các thay đổi này?', { title: 'Chưa lưu', confirmLabel: 'Bỏ thay đổi', danger: true })
})
const beforeUnload = (e: BeforeUnloadEvent) => {
  if (dirty.value) e.preventDefault()
}
const onKey = (e: KeyboardEvent) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault()
    void save(false)
  }
}
onMounted(() => {
  addEventListener('beforeunload', beforeUnload)
  addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  removeEventListener('beforeunload', beforeUnload)
  removeEventListener('keydown', onKey)
})

// ---------------------------------------------------------------- display helpers
const category = computed(() => categories.value.find((c) => c.id === form.categoryId))
const slugShown = computed(() => form.slug || slugify(form.title) || 'duong-dan')
const siteUrl = computed(() => {
  const cat = category.value?.slug ?? '…'
  return props.kind === 'poem' ? `${SITE_URL}/tho/${cat}#${slugShown.value}` : props.kind === 'article' ? `${SITE_URL}/bai-viet/${cat}/${slugShown.value}` : `${SITE_URL}/nhac/${slugShown.value}`
})
const status = computed(() => entry.value?.status ?? 'draft')
const article = computed(() => form.data as typeof ARTICLE_DATA & Record<string, unknown>)
const excerptPlaceholder = computed(() => autoExcerpt(form.body) || 'Để trống: tự lấy khoảng 260 ký tự đầu bài.')
const setText = (key: string, value: string) => (form.data[key] = value.trim() ? value : null)
</script>

<template>
  <section class="lt-page lt-editor-page">
    <header class="lt-head">
      <div>
        <RouterLink :to="`/admin/${k.path}`" class="lt-back"><CmsIcon name="arrow-left" :size="14" /> {{ k.many }}</RouterLink>
        <h1>{{ isNew ? `Thêm ${k.one}` : form.title || entry?.title || 'Không tên' }}</h1>
      </div>
      <div class="lt-actions">
        <span v-if="dirty" class="lt-unsaved">Chưa lưu</span>
        <button type="button" class="cms-button cms-button--secondary" :disabled="busy || loading" @click="preview"><CmsIcon name="eye" :size="14" /><span>Xem trước</span></button>
        <template v-if="status === 'published'">
          <button type="button" class="cms-button cms-button--primary" data-action="save" :disabled="busy || loading" @click="save(false)">Lưu &amp; cập nhật website</button>
        </template>
        <template v-else>
          <button type="button" class="cms-button cms-button--secondary" data-action="save" :disabled="busy || loading" @click="save(false)">Lưu nháp</button>
          <button type="button" class="cms-button cms-button--primary" data-action="publish" :disabled="busy || loading" @click="save(true)">Lưu &amp; đăng</button>
        </template>
      </div>
    </header>

    <p v-if="error" class="cms-error">{{ error }}</p>
    <p v-else-if="loading" class="cms-muted">Đang tải…</p>

    <div v-else class="lt-editor-grid">
      <div class="lt-main">
        <div class="lt-card">
          <label class="lt-field">
            <span>Tên {{ k.one }} <b class="cms-required">*</b></span>
            <input v-model="form.title" class="cms-input lt-input-title" maxlength="200" :placeholder="`Tên ${k.one}`" />
            <small v-if="fieldErrors.title" class="lt-field-error">{{ fieldErrors.title }}</small>
          </label>
          <label class="lt-field">
            <span>Đường dẫn</span>
            <div class="lt-slug">
              <span class="lt-slug__prefix">{{ siteUrl.slice(SITE_URL.length, siteUrl.length - slugShown.length) }}</span>
              <input v-model="form.slug" class="cms-input cms-input--mono" maxlength="90" :placeholder="slugify(form.title) || 'tu-tao-tu-ten'" />
            </div>
            <small v-if="fieldErrors.slug" class="lt-field-error">{{ fieldErrors.slug }}</small>
            <small v-else class="cms-muted">Để trống thì tự tạo từ tên. Chỉ dùng chữ thường không dấu, số và dấu gạch ngang. Đổi đường dẫn của bài đã đăng sẽ làm link cũ không mở được.</small>
          </label>
        </div>

        <div v-if="kind === 'poem'" class="lt-card">
          <div class="lt-card__head">
            <h2>Nội dung bài thơ</h2>
          </div>
          <p class="lt-help">
            <b>Enter</b> để xuống dòng. Để trống một dòng (bấm Enter hai lần) để sang khổ mới. Dán từ Word cũng được, khổ thơ được nhận theo dòng trống.
            Dòng ghi chú như “(Canberra 25/10/2023)” có thể in nghiêng bằng nút <i>I</i>.
          </p>
          <RichEditor v-model="form.body" :adapter="poemEditor" placeholder="Gõ hoặc dán bài thơ vào đây…" />
          <small v-if="fieldErrors.body" class="lt-field-error">{{ fieldErrors.body }}</small>
        </div>

        <div v-else-if="kind === 'article'" class="lt-card">
          <div class="lt-card__head">
            <h2>Nội dung bài viết</h2>
          </div>
          <p class="lt-help">
            Chọn “Tiêu đề mục” trong ô <b>Kiểu đoạn</b> cho các đề mục. Ảnh: bấm nút ảnh, kéo thả hoặc dán trực tiếp, ảnh tự tải lên và thu nhỏ; bật “Hiện chú thích dưới ảnh” để ghi chú ảnh.
            Video YouTube: bấm nút video rồi dán link. <b>Ctrl+S</b> để lưu nhanh.
          </p>
          <RichEditor v-model="form.body" :adapter="articleEditor" placeholder="Gõ hoặc dán nội dung bài viết…" />
          <small v-if="fieldErrors.body" class="lt-field-error">{{ fieldErrors.body }}</small>
        </div>

        <SongFields v-else :data="form.data" :score="score" :entry-id="entry?.id ?? null" :errors="fieldErrors" />
      </div>

      <aside class="lt-side">
        <div class="lt-card">
          <div class="lt-card__head">
            <h2>Trạng thái</h2>
            <span :class="['cms-status', status === 'published' ? 'cms-status--published' : 'cms-status--draft']">{{ status === 'published' ? 'Đã đăng' : 'Nháp' }}</span>
          </div>
          <p class="cms-muted lt-small">
            <template v-if="isNew">Bài mới chưa có trên website. “Lưu nháp” để lưu lại, “Lưu &amp; đăng” để đăng luôn.</template>
            <template v-else-if="status === 'published'">Bài đang hiển thị trên website. Mỗi lần lưu, website cập nhật ngay.</template>
            <template v-else>Bản nháp, người xem website chưa thấy.</template>
          </p>
          <p v-if="entry" class="cms-muted lt-small">Sửa lần cuối: {{ showTime(entry.updatedAt) }}</p>
          <p v-if="category && !category.isVisible" class="lt-warn lt-small">{{ k.category }} “{{ category.title }}” đang ẩn nên bài chưa hiện trên website dù đã đăng.</p>
          <div class="lt-side-actions">
            <a v-if="entry && status === 'published'" :href="siteUrl" target="_blank" rel="noopener" class="cms-button cms-button--ghost"><CmsIcon name="globe" :size="14" /><span>Xem trên website</span></a>
            <button v-if="entry && status === 'published'" type="button" class="cms-button cms-button--ghost" @click="unpublish"><CmsIcon name="eye-off" :size="14" /><span>Gỡ khỏi website</span></button>
            <button v-if="entry" type="button" class="cms-button cms-button--danger" @click="remove"><CmsIcon name="delete" :size="14" /><span>Xoá</span></button>
          </div>
        </div>

        <div class="lt-card">
          <label class="lt-field">
            <span>{{ k.category }} <b class="cms-required">*</b></span>
            <select v-model="form.categoryId" class="cms-input">
              <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.title }}{{ c.isVisible ? '' : ' (đang ẩn)' }}</option>
            </select>
            <small v-if="fieldErrors.categoryId" class="lt-field-error">{{ fieldErrors.categoryId }}</small>
            <small v-else-if="!categories.length" class="lt-field-error">Chưa có {{ k.category.toLowerCase() }} nào. <RouterLink :to="`/admin/chuyen-muc?loai=${k.path}`">Tạo {{ k.category.toLowerCase() }}</RouterLink> trước.</small>
          </label>
          <label v-if="kind !== 'song'" class="lt-field">
            <span>Ngày {{ kind === 'poem' ? 'sáng tác' : 'viết' }}</span>
            <input v-model="form.dateText" class="cms-input" placeholder="vd. 26/11/2024" inputmode="numeric" />
            <small v-if="fieldErrors.date" class="lt-field-error">{{ fieldErrors.date }}</small>
            <small v-else class="cms-muted">Ngày/tháng/năm, hoặc chỉ tháng/năm, hoặc chỉ năm. Để trống nếu không rõ.</small>
          </label>
        </div>

        <div v-if="kind === 'article'" class="lt-card">
          <div class="lt-field">
            <span>Ảnh bìa</span>
            <CmsImageField :model-value="article.coverKey ?? undefined" preset="cover" @update:model-value="(v?: string) => (form.data.coverKey = v ?? null)" />
            <small class="cms-muted">Hiện ở đầu bài và trong danh sách. Để trống thì danh sách hiện chữ cái đầu của tên bài.</small>
          </div>
          <label class="lt-field">
            <span>Tác giả</span>
            <input :value="article.author ?? ''" class="cms-input" placeholder="Lê Tự Minh" @input="setText('author', ($event.target as HTMLInputElement).value)" />
            <small class="cms-muted">Để trống: Lê Tự Minh.</small>
          </label>
          <label class="lt-field">
            <span>Tóm tắt</span>
            <textarea :value="article.excerpt ?? ''" class="cms-input" rows="4" maxlength="600" :placeholder="excerptPlaceholder" @input="setText('excerpt', ($event.target as HTMLTextAreaElement).value)" />
            <small class="cms-muted">Hiện trong danh sách bài và khi chia sẻ link.</small>
          </label>
        </div>

        <div v-if="kind === 'article'" class="lt-card">
          <label class="lt-check">
            <input v-model="form.data.excerptOnly" type="checkbox" />
            <span>Bài trích từ báo khác</span>
          </label>
          <small class="cms-muted">Bật khi chỉ đăng đoạn trích: cuối bài có ghi chú bản quyền và nút “Đọc toàn văn” dẫn tới bài gốc.</small>
          <label class="lt-field">
            <span>Tên nguồn</span>
            <input :value="article.sourceName ?? ''" class="cms-input" placeholder="vd. Báo Nhân Dân" @input="setText('sourceName', ($event.target as HTMLInputElement).value)" />
          </label>
          <label class="lt-field">
            <span>Link bài gốc</span>
            <input :value="article.sourceUrl ?? ''" class="cms-input cms-input--mono" placeholder="https://…" @input="setText('sourceUrl', ($event.target as HTMLInputElement).value)" />
            <small v-if="fieldErrors.data && /link|http/i.test(fieldErrors.data)" class="lt-field-error">{{ fieldErrors.data }}</small>
          </label>
        </div>

        <details v-if="entry" class="lt-card lt-history" @toggle="($event.target as HTMLDetailsElement).open && !revisions && loadRevisions()">
          <summary><CmsIcon name="history" :size="14" /> Lịch sử chỉnh sửa</summary>
          <p class="cms-muted lt-small">Mỗi lần lưu tạo một phiên bản (giữ 30 bản gần nhất).</p>
          <p v-if="!revisions" class="cms-muted lt-small">Đang tải…</p>
          <ul v-else class="lt-revisions">
            <li v-for="(r, i) in revisions" :key="r.id">
              <div>
                <strong>{{ showTime(r.createdAt) }}</strong>
                <span class="cms-muted">{{ r.title }}</span>
              </div>
              <span v-if="i === 0" class="cms-muted lt-small">Hiện tại</span>
              <button v-else type="button" class="cms-button cms-button--ghost" @click="restore(r)">Khôi phục</button>
            </li>
          </ul>
        </details>
      </aside>
    </div>
  </section>
</template>
