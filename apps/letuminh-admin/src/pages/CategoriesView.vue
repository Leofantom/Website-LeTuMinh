<script setup lang="ts">
import { CmsIcon, CmsOrderBar, useSortable } from '@mini-cms/admin'
import { computed, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { slugify } from '../../../letuminh-api/src/library/text'
import { ApiError, errorText, KIND, kindFromPath, library, type Category, type Kind } from '../library/api'
import { SITE_URL } from '../session'
import { confirmAction, toast } from '../ui'

const route = useRoute()
const router = useRouter()
const KINDS: Kind[] = ['poem', 'article', 'song']
const kind = computed<Kind>(() => kindFromPath(String(route.query.loai ?? '')) ?? 'poem')
const k = computed(() => KIND[kind.value])

const section = reactive({ title: '', intro: '' })
const sectionSaved = ref('')
const categories = ref<Category[]>([])
const loading = ref(true)
const busy = ref(false)
const error = ref('')

const load = async () => {
  loading.value = true
  error.value = ''
  try {
    const [s, cats] = await Promise.all([library.section(kind.value), library.categories(kind.value)])
    Object.assign(section, s)
    sectionSaved.value = JSON.stringify(s)
    categories.value = cats
    sortable.reset()
  } catch (e) {
    error.value = errorText(e)
  } finally {
    loading.value = false
  }
}
watch(kind, load, { immediate: true })

const sortable = useSortable(() => categories.value, (c) => c.id)
const saveOrder = async () => {
  busy.value = true
  try {
    categories.value = await library.reorderCategories(kind.value, sortable.items.value.map((c) => c.id))
    sortable.reset()
    toast('Đã lưu thứ tự. Website đã cập nhật.')
  } catch (e) {
    toast(errorText(e), 'error')
  } finally {
    busy.value = false
  }
}

const sectionDirty = computed(() => JSON.stringify({ title: section.title, intro: section.intro }) !== sectionSaved.value)
const saveSection = async () => {
  busy.value = true
  try {
    const s = await library.saveSection(kind.value, { title: section.title, intro: section.intro })
    sectionSaved.value = JSON.stringify(s)
    toast('Đã lưu. Website đã cập nhật.')
  } catch (e) {
    toast(errorText(e), 'error')
  } finally {
    busy.value = false
  }
}

// ---------------------------------------------------------------- create / edit dialog
const editing = ref<{ id: string | null; title: string; slug: string; description: string; isVisible: boolean; error: string; field: string } | null>(null)
const openCreate = () => (editing.value = { id: null, title: '', slug: '', description: '', isVisible: true, error: '', field: '' })
const openEdit = (c: Category) => (editing.value = { id: c.id, title: c.title, slug: c.slug, description: c.description, isVisible: c.isVisible, error: '', field: '' })
const submit = async () => {
  const e = editing.value
  if (!e || busy.value) return
  const old = e.id ? categories.value.find((c) => c.id === e.id) : null
  if (old && old.slug !== e.slug.trim() && old.published > 0) {
    const ok = await confirmAction(`Đổi đường dẫn từ “${old.slug}” sang “${e.slug.trim() || slugify(e.title)}”? Các link cũ tới ${k.value.category.toLowerCase()} này sẽ không mở được nữa.`, {
      title: 'Đổi đường dẫn',
      confirmLabel: 'Đổi đường dẫn',
      danger: true,
    })
    if (!ok) return
  }
  busy.value = true
  try {
    const body = { title: e.title.trim(), slug: e.slug.trim(), description: e.description.trim(), isVisible: e.isVisible }
    if (e.id) await library.updateCategory(e.id, body)
    else await library.createCategory(kind.value, body)
    editing.value = null
    toast(e.id ? 'Đã lưu.' : `Đã thêm ${k.value.category.toLowerCase()}.`)
    categories.value = await library.categories(kind.value)
  } catch (err) {
    e.error = errorText(err)
    e.field = err instanceof ApiError ? (err.field ?? '') : ''
  } finally {
    busy.value = false
  }
}

const toggleVisible = async (c: Category) => {
  const hide = c.isVisible
  const ok = await confirmAction(
    hide ? `Ẩn “${c.title}” khỏi website? ${c.published} bài trong đó sẽ không hiện cho người xem (bài không bị xoá).` : `Hiện lại “${c.title}” trên website cùng ${c.published} bài đã đăng?`,
    { title: hide ? `Ẩn ${k.value.category.toLowerCase()}` : `Hiện ${k.value.category.toLowerCase()}`, confirmLabel: hide ? 'Ẩn' : 'Hiện', danger: hide },
  )
  if (!ok) return
  try {
    await library.updateCategory(c.id, { title: c.title, slug: c.slug, description: c.description, isVisible: !hide })
    c.isVisible = !hide
    toast(hide ? 'Đã ẩn khỏi website.' : 'Đã hiện trên website.')
  } catch (e) {
    toast(errorText(e), 'error')
  }
}

const remove = async (c: Category) => {
  const others = categories.value.filter((x) => x.id !== c.id)
  if (c.total > 0 && !others.length) {
    toast(`“${c.title}” còn ${c.total} bài. Hãy tạo ${k.value.category.toLowerCase()} khác để chuyển bài sang trước khi xoá.`, 'error')
    return
  }
  const select = c.total > 0 ? { label: `Chuyển ${c.total} bài sang`, options: others.map((o) => ({ value: o.id, label: o.title })), value: others[0]!.id } : undefined
  const ok = await confirmAction(
    c.total > 0 ? `“${c.title}” còn ${c.total} bài. Các bài này sẽ được chuyển sang ${k.value.category.toLowerCase()} khác rồi “${c.title}” bị xoá.` : `Xoá “${c.title}”? ${k.value.category} này đang trống.`,
    { title: `Xoá ${k.value.category.toLowerCase()}`, confirmLabel: c.total > 0 ? 'Chuyển bài và xoá' : 'Xoá', danger: true, select },
  )
  if (!ok) return
  try {
    const res = await library.deleteCategory(c.id, select?.value)
    toast(res.moved ? `Đã chuyển ${res.moved} bài và xoá.` : 'Đã xoá.')
    categories.value = await library.categories(kind.value)
  } catch (e) {
    toast(errorText(e), 'error')
  }
}

const switchKind = (next: Kind) => router.replace({ query: { loai: KIND[next].path } })
const siteUrl = (c: Category) => (kind.value === 'song' ? `${SITE_URL}/nhac?nhom=${c.slug}` : `${SITE_URL}${k.value.site}/${c.slug}`)
</script>

<template>
  <section class="lt-page">
    <header class="lt-head">
      <div>
        <h1>Chuyên mục</h1>
        <p class="cms-muted">Tiêu đề trang và các nhóm bài của Thơ, Bài viết, Nhạc.</p>
      </div>
    </header>

    <div class="cms-section-tabs lt-tabs" role="tablist">
      <button v-for="x in KINDS" :key="x" type="button" role="tab" :class="['cms-section-tab', { 'cms-section-tab--active': kind === x }]" @click="switchKind(x)">{{ KIND[x].many }}</button>
    </div>

    <p v-if="error" class="cms-error">{{ error }}</p>

    <div v-if="!loading" class="lt-card">
      <div class="lt-card__head">
        <h2>Trang {{ k.many }} <a :href="`${SITE_URL}${k.site}`" target="_blank" rel="noopener" class="lt-small">{{ k.site }} ↗</a></h2>
      </div>
      <div class="lt-grid-2">
        <label class="lt-field">
          <span>Tiêu đề trang</span>
          <input v-model="section.title" class="cms-input" maxlength="120" />
        </label>
        <label class="lt-field">
          <span>Lời giới thiệu</span>
          <textarea v-model="section.intro" class="cms-input" rows="3" maxlength="1000" />
          <small class="cms-muted">Hiện dưới tiêu đề ở đầu trang.</small>
        </label>
      </div>
      <div class="lt-form-actions">
        <button type="button" class="cms-button cms-button--primary" :disabled="!sectionDirty || busy" @click="saveSection">Lưu</button>
      </div>
    </div>

    <div v-if="!loading" class="lt-card lt-card--flush">
      <div class="lt-card__head lt-card__head--pad">
        <h2>{{ k.categories }}</h2>
        <button type="button" class="cms-button cms-button--primary" @click="openCreate"><CmsIcon name="plus" :size="14" /><span>Thêm {{ k.category.toLowerCase() }}</span></button>
      </div>
      <p class="lt-help lt-help--pad">Kéo biểu tượng <CmsIcon name="grip" :size="13" class="lt-inline-icon" /> để đổi thứ tự hiển thị trên website. {{ k.category }} chưa có bài đã đăng sẽ không hiện ra ngoài.</p>
      <table class="cms-table lt-table">
        <thead>
          <tr>
            <th style="width: 40px"></th>
            <th>Tên</th>
            <th style="width: 130px">Số bài</th>
            <th style="width: 120px">Hiển thị</th>
            <th style="width: 150px"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in sortable.items.value" :key="c.id" v-bind="sortable.rowProps(c)" :class="{ 'lt-row-muted': !c.isVisible }">
            <td><button v-bind="sortable.handleProps(c)"><CmsIcon name="grip" :size="15" /></button></td>
            <td>
              <strong>{{ c.title }}</strong>
              <div class="lt-sub">/{{ c.slug }}<template v-if="c.description"> · {{ c.description.slice(0, 90) }}{{ c.description.length > 90 ? '…' : '' }}</template></div>
            </td>
            <td>
              <RouterLink :to="{ path: `/admin/${k.path}`, query: { chuyenmuc: c.id } }">{{ c.published }} đã đăng</RouterLink>
              <div v-if="c.total > c.published" class="lt-sub">{{ c.total - c.published }} nháp</div>
            </td>
            <td>
              <span :class="['cms-status', c.isVisible ? 'cms-status--visible' : 'cms-status--hidden']">{{ c.isVisible ? 'Đang hiện' : 'Đang ẩn' }}</span>
            </td>
            <td>
              <div class="lt-row-actions">
                <a v-if="c.isVisible && c.published" :href="siteUrl(c)" target="_blank" rel="noopener" class="cms-button cms-button--ghost cms-button--icon" title="Xem trên website" aria-label="Xem trên website"><CmsIcon name="globe" :size="15" /></a>
                <button type="button" class="cms-button cms-button--ghost cms-button--icon" :title="c.isVisible ? 'Ẩn khỏi website' : 'Hiện trên website'" :aria-label="c.isVisible ? 'Ẩn khỏi website' : 'Hiện trên website'" @click="toggleVisible(c)">
                  <CmsIcon :name="c.isVisible ? 'eye' : 'eye-off'" :size="15" />
                </button>
                <button type="button" class="cms-button cms-button--ghost cms-button--icon" title="Sửa" aria-label="Sửa" @click="openEdit(c)"><CmsIcon name="edit" :size="15" /></button>
                <button type="button" class="cms-button cms-button--danger cms-button--icon" title="Xoá" aria-label="Xoá" @click="remove(c)"><CmsIcon name="delete" :size="15" /></button>
              </div>
            </td>
          </tr>
          <tr v-if="!categories.length">
            <td colspan="5" class="cms-muted lt-empty">Chưa có {{ k.category.toLowerCase() }} nào.</td>
          </tr>
        </tbody>
      </table>
    </div>
    <CmsOrderBar v-if="sortable.dirty.value" :busy="busy" @save="saveOrder" @cancel="sortable.reset()" />

    <div v-if="editing" class="lt-modal-backdrop" @click.self="editing = null" @keydown.esc="editing = null">
      <form class="lt-modal lt-modal--form" @submit.prevent="submit">
        <h3>{{ editing.id ? `Sửa ${k.category.toLowerCase()}` : `Thêm ${k.category.toLowerCase()}` }}</h3>
        <label class="lt-field">
          <span>Tên <b class="cms-required">*</b></span>
          <input v-model="editing.title" class="cms-input" maxlength="120" required autofocus />
        </label>
        <label class="lt-field">
          <span>Đường dẫn</span>
          <div class="lt-slug">
            <span class="lt-slug__prefix">{{ kind === 'song' ? '/nhac?nhom=' : `${k.site}/` }}</span>
            <input v-model="editing.slug" class="cms-input cms-input--mono" maxlength="90" :placeholder="slugify(editing.title) || 'tu-tao-tu-ten'" />
          </div>
          <small class="cms-muted">Để trống thì tự tạo từ tên.</small>
        </label>
        <label v-if="kind !== 'song'" class="lt-field">
          <span>Mô tả</span>
          <textarea v-model="editing.description" class="cms-input" rows="3" maxlength="1000" />
          <small class="cms-muted">Hiện dưới tên {{ k.category.toLowerCase() }} trên website.</small>
        </label>
        <label class="lt-check">
          <input v-model="editing.isVisible" type="checkbox" />
          <span>Hiện trên website</span>
        </label>
        <p v-if="editing.error" class="lt-field-error">{{ editing.error }}</p>
        <footer>
          <button type="button" class="cms-button cms-button--ghost" @click="editing = null">Huỷ</button>
          <button type="submit" class="cms-button cms-button--primary" :disabled="busy">{{ editing.id ? 'Lưu' : 'Thêm' }}</button>
        </footer>
      </form>
    </div>
  </section>
</template>
