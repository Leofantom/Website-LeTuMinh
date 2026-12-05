<script setup lang="ts">
import { CmsIcon } from '@mini-cms/admin'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { errorText, library, type SlurMode, type SongData } from '../library/api'
import { buildScore, lyricsInFile, readUpload, scoreInfo, type VerseReport } from '../library/score'
import { confirmAction, toast } from '../ui'
import ScorePreview from './ScorePreview.vue'

const props = defineProps<{
  entryId: string | null
  errors: Record<string, string>
}>()
// Both objects belong to the editor page: this component fills them in place and the page saves them.
const data = defineModel<Record<string, unknown>>('data', { required: true })
const score = defineModel<{ base: string | null; loaded: boolean; changed: boolean }>('score', { required: true })

const song = computed(() => data.value as unknown as SongData)
const tab = ref<'info' | 'score' | 'lyrics' | 'video'>('info')
const loadingScore = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const loadBase = async () => {
  if (score.value.loaded || !props.entryId || loadingScore.value) return
  loadingScore.value = true
  try {
    score.value.base = await library.scoreBase(props.entryId)
    score.value.loaded = true
  } catch (e) {
    toast(errorText(e), 'error')
  } finally {
    loadingScore.value = false
  }
}
onMounted(loadBase)
watch(() => props.entryId, loadBase)

const info = computed(() => {
  if (!score.value.base) return null
  try {
    return scoreInfo(score.value.base)
  } catch {
    return null
  }
})

/** The score with the current lyrics and tempo, recomputed while typing. */
const built = ref<{ xml: string; reports: VerseReport[] } | null>(null)
const buildError = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
const rebuild = () => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (!score.value.base) {
      built.value = null
      return
    }
    try {
      built.value = buildScore(score.value.base, song.value.lyrics, song.value.tempo)
      buildError.value = ''
    } catch (e) {
      buildError.value = (e as Error).message
    }
  }, 250)
}
watch(() => [score.value.base, JSON.stringify(song.value.lyrics), song.value.tempo], rebuild, { immediate: true })

const pick = () => fileInput.value?.click()
const onFile = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (score.value.base && !(await confirmAction(`Thay bản nhạc hiện tại bằng “${file.name}”? Lời đang soạn được giữ nguyên.`, { title: 'Thay bản nhạc', confirmLabel: 'Thay' }))) return
  try {
    const { xml, info: fileInfo } = await readUpload(file)
    score.value.base = xml
    score.value.changed = true
    score.value.loaded = true
    const typed = song.value.lyrics.verses.some((v) => v.trim())
    if (!typed && fileInfo.lyricVerses.length) {
      const verses = lyricsInFile(xml, song.value.lyrics.slurMode)
      if (verses.length) song.value.lyrics.verses = verses
      toast(`Đã đọc bản nhạc và lấy ${verses.length} lời có sẵn trong tệp. Kiểm tra ở thẻ Lời.`)
    } else toast(`Đã đọc bản nhạc: ${fileInfo.measures} ô nhịp. Bấm Lưu để cập nhật.`)
  } catch (e) {
    toast((e as Error).message || 'Không đọc được tệp.', 'error')
  }
}
const removeScore = async () => {
  if (!(await confirmAction('Bỏ bản nhạc của bài này? Trang bài hát sẽ chỉ còn lời và video. Lời đang soạn vẫn được giữ.', { title: 'Bỏ bản nhạc', confirmLabel: 'Bỏ bản nhạc', danger: true }))) return
  score.value.base = null
  score.value.changed = true
}
const download = () => {
  if (!built.value) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([built.value.xml], { type: 'application/vnd.recordare.musicxml+xml' }))
  a.download = 'ban-nhac.musicxml'
  a.click()
  URL.revokeObjectURL(a.href)
}

// ---------------------------------------------------------------- lyrics
const versesBox = ref<HTMLElement | null>(null)
const addVerse = async () => {
  song.value.lyrics.verses.push('')
  await nextTick()
  const boxes = versesBox.value?.querySelectorAll('textarea')
  boxes?.[boxes.length - 1]?.focus()
}
const removeVerse = async (i: number) => {
  const v = song.value.lyrics.verses[i] ?? ''
  if (v.trim() && !(await confirmAction(`Xoá lời ${i + 1}?`, { title: 'Xoá lời', confirmLabel: 'Xoá', danger: true }))) return
  song.value.lyrics.verses.splice(i, 1)
  if (!song.value.lyrics.verses.length) song.value.lyrics.verses.push('')
}
const takeFromFile = async () => {
  if (!score.value.base) return
  const verses = lyricsInFile(score.value.base, song.value.lyrics.slurMode)
  if (!verses.length) {
    toast('Tệp bản nhạc không có lời.', 'error')
    return
  }
  if (song.value.lyrics.verses.some((v) => v.trim()) && !(await confirmAction(`Thay toàn bộ lời đang soạn bằng ${verses.length} lời có trong tệp bản nhạc?`, { title: 'Lấy lời từ tệp', confirmLabel: 'Thay lời', danger: true }))) return
  song.value.lyrics.verses = verses
}
const report = (i: number) => built.value?.reports.find((r) => r.verse === i + 1)
const reportText = (r: VerseReport | undefined) => {
  if (!r || !r.words) return ''
  if (r.overflowAt) return `Thừa chữ: từ “${r.overflowAt.word}” (chữ thứ ${r.overflowAt.index + 1}) không còn nốt để đặt, bị dồn vào nốt cuối.`
  return `Đã đặt ${r.placed} chữ lên nốt${r.freeLeft ? ` · còn ${r.freeLeft} nốt trống ở cuối` : ' · vừa khít'}`
}
const SLUR_MODES: { value: SlurMode; label: string; hint: string }[] = [
  { value: 'auto', label: 'Theo dấu luyến (khuyên dùng)', hint: 'Các nốt trong một dấu luyến hát chung một chữ.' },
  { value: 'slur2', label: 'Dấu luyến chỉ nối 2 nốt', hint: 'Dùng khi bản nhạc quét từ sách có dấu luyến kéo quá dài: mỗi dấu luyến chỉ giữ chữ thêm một nốt.' },
  { value: 'noslur', label: 'Bỏ qua dấu luyến', hint: 'Mỗi nốt một chữ (trừ nốt nối bằng dấu nối cùng cao độ).' },
]
const slurHint = computed(() => SLUR_MODES.find((m) => m.value === song.value.lyrics.slurMode)?.hint ?? '')
const setText = (key: keyof SongData, value: string) => (data.value[key] = value.trim() ? value : null)
const setNumber = (key: 'tempo' | 'page', value: string) => (data.value[key] = value.trim() ? Number(value) : null)
// Same links the site accepts (youtubeId in the site renderer).
const videoId = computed(
  () => song.value.video?.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/)?.[1] ?? null,
)
const lyricsCount = computed(() => song.value.lyrics.verses.filter((v) => v.trim()).length)
</script>

<template>
  <div class="lt-card lt-song">
    <div class="cms-section-tabs lt-tabs" role="tablist">
      <button type="button" role="tab" :class="['cms-section-tab', { 'cms-section-tab--active': tab === 'info' }]" @click="tab = 'info'">Thông tin</button>
      <button type="button" role="tab" :class="['cms-section-tab', { 'cms-section-tab--active': tab === 'score' }]" @click="tab = 'score'">
        Bản nhạc <span v-if="!score.base && score.loaded" class="lt-dot" title="Chưa có bản nhạc" />
      </button>
      <button type="button" role="tab" :class="['cms-section-tab', { 'cms-section-tab--active': tab === 'lyrics' }]" @click="tab = 'lyrics'">
        Lời <small class="cms-muted">{{ lyricsCount }}</small>
        <span v-if="built?.reports.some((r) => r.overflowAt || r.badJumps.length)" class="lt-dot" title="Có lời chưa khớp nốt" />
      </button>
      <button type="button" role="tab" :class="['cms-section-tab', { 'cms-section-tab--active': tab === 'video' }]" @click="tab = 'video'">Video</button>
    </div>

    <!-- Thông tin -->
    <div v-show="tab === 'info'" class="lt-tab-body">
      <div class="lt-grid-2">
        <label class="lt-field">
          <span>Tên bản gốc</span>
          <input :value="song.original ?? ''" class="cms-input" placeholder="vd. Подмосковные вечера" @input="setText('original', ($event.target as HTMLInputElement).value)" />
          <small class="cms-muted">Với bài dịch: tên bài hát gốc. Để trống nếu là bài sáng tác.</small>
        </label>
        <label class="lt-field">
          <span>Nhạc sĩ</span>
          <input :value="song.composer ?? ''" class="cms-input" placeholder="vd. V. Solovyov-Sedoy" @input="setText('composer', ($event.target as HTMLInputElement).value)" />
        </label>
      </div>
      <label class="lt-field">
        <span>Ghi công</span>
        <input :value="song.credit ?? ''" class="cms-input" placeholder="vd. Lời Việt: Lê Tự Minh" @input="setText('credit', ($event.target as HTMLInputElement).value)" />
        <small class="cms-muted">Hiện ngay dưới tên bài, ví dụ “Lời Việt: Lê Tự Minh” hoặc “Thơ: Lê Tự Minh · Nhạc: …”.</small>
      </label>
      <div class="lt-grid-2">
        <label class="lt-field">
          <span>Trang trong sách “Trở về”</span>
          <input :value="song.page ?? ''" class="cms-input" type="number" min="1" max="9999" placeholder="vd. 181" @input="setNumber('page', ($event.target as HTMLInputElement).value)" />
          <small class="cms-muted">Chỉ điền khi bản nhạc được quét từ sách: trang bài hát sẽ ghi nguồn và lưu ý bản quét.</small>
        </label>
        <label class="lt-field">
          <span>Ghi chú</span>
          <input :value="song.note ?? ''" class="cms-input" placeholder="vd. Viết năm 1985 tại Moskva" @input="setText('note', ($event.target as HTMLInputElement).value)" />
        </label>
      </div>
    </div>

    <!-- Bản nhạc -->
    <div v-show="tab === 'score'" class="lt-tab-body">
      <input ref="fileInput" type="file" accept=".musicxml,.xml,.mxl" hidden @change="onFile" />
      <p v-if="loadingScore" class="cms-muted">Đang tải bản nhạc…</p>
      <template v-else-if="!score.base">
        <div class="lt-drop" @click="pick">
          <strong>Chưa có bản nhạc</strong>
          <span>Bấm để chọn tệp MusicXML (.musicxml, .mxl hoặc .xml)</span>
        </div>
        <details class="lt-help-box">
          <summary>Lấy tệp MusicXML ở đâu?</summary>
          <ul>
            <li><b>Có tệp MuseScore / Sibelius / Finale:</b> mở bài rồi chọn Xuất (Export) → MusicXML.</li>
            <li><b>Chỉ có bản in hoặc PDF:</b> quét bằng phần mềm nhận dạng bản nhạc (Audiveris, PlayScore 2, ScanScore…), sửa nốt sai trong MuseScore rồi xuất MusicXML.</li>
            <li><b>Chỉ có tệp MIDI:</b> mở bằng MuseScore, chỉnh lại nhịp và nốt rồi xuất MusicXML. MIDI không có lời và dấu luyến nên cần chỉnh tay.</li>
          </ul>
          Lời không cần có sẵn trong tệp: soạn ở thẻ <b>Lời</b>, hệ thống tự đặt từng chữ lên nốt.
        </details>
        <p v-if="errors.scoreBase" class="lt-field-error">{{ errors.scoreBase }}</p>
      </template>
      <template v-else>
        <div class="lt-score-head">
          <div class="lt-score-facts">
            <span v-if="info"><b>{{ info.measures }}</b> ô nhịp</span>
            <span v-if="info?.time">Nhịp <b>{{ info.time }}</b></span>
            <span v-if="info?.tempo">Tempo trong tệp <b>♩ = {{ info.tempo }}</b></span>
            <span v-if="score.changed" class="lt-tag lt-tag--warn">Tệp mới, chưa lưu</span>
          </div>
          <div class="lt-actions">
            <button type="button" class="cms-button cms-button--secondary" @click="pick">Thay tệp khác</button>
            <button type="button" class="cms-button cms-button--ghost" :disabled="!built" title="Tải bản nhạc kèm lời hiện tại" @click="download">Tải về</button>
            <button type="button" class="cms-button cms-button--danger" @click="removeScore">Bỏ bản nhạc</button>
          </div>
        </div>
        <p v-if="errors.scoreBase" class="lt-field-error">{{ errors.scoreBase }}</p>
        <p v-if="info?.badMeasures.length" class="lt-warn">
          {{ info.badMeasures.length }} ô nhịp có tổng trường độ không khớp số chỉ nhịp (ô {{ info.badMeasures.slice(0, 8).map((b) => b.number).join(', ') }}{{ info.badMeasures.length > 8 ? '…' : '' }}).
          Thường do nhận dạng sai nốt khi quét; bản nhạc vẫn hiển thị và phát được, nên sửa trong MuseScore nếu nghe thấy lệch phách.
        </p>
        <label class="lt-field lt-field--inline">
          <span>Tốc độ phát</span>
          <span class="lt-tempo">♩ = <input :value="song.tempo ?? ''" class="cms-input" type="number" min="20" max="240" :placeholder="String(info?.tempo ?? 80)" @input="setNumber('tempo', ($event.target as HTMLInputElement).value)" /></span>
          <small class="cms-muted">Số phách mỗi phút khi bấm nghe trên website. Để trống: dùng tempo trong tệp (hoặc 80).</small>
        </label>
        <p v-if="errors.tempo" class="lt-field-error">{{ errors.tempo }}</p>
        <p v-if="buildError" class="lt-field-error">{{ buildError }}</p>
        <ScorePreview v-if="built && tab === 'score'" :xml="built.xml" />
      </template>
    </div>

    <!-- Lời -->
    <div v-show="tab === 'lyrics'" class="lt-tab-body">
      <div class="lt-grid-2">
        <label class="lt-field">
          <span>Cách xử lý dấu luyến</span>
          <select v-model="song.lyrics.slurMode" class="cms-input">
            <option v-for="m in SLUR_MODES" :key="m.value" :value="m.value">{{ m.label }}</option>
          </select>
          <small class="cms-muted">{{ slurHint }}</small>
        </label>
        <div class="lt-field lt-field--end">
          <button v-if="score.base && info?.lyricVerses.length" type="button" class="cms-button cms-button--secondary" @click="takeFromFile">Lấy lời có sẵn trong tệp bản nhạc</button>
        </div>
      </div>

      <p v-if="!score.base" class="lt-warn">Bài chưa có bản nhạc: lời vẫn được lưu nhưng chỉ hiện khi có bản nhạc. Tải bản nhạc ở thẻ “Bản nhạc”.</p>

      <div ref="versesBox">
        <div v-for="(_, i) in song.lyrics.verses" :key="i" class="lt-verse">
          <div class="lt-verse__head">
            <strong>Lời {{ i + 1 }}</strong>
            <span v-if="report(i)" :class="['lt-small', report(i)!.overflowAt ? 'lt-field-error' : 'cms-muted']">{{ reportText(report(i)) }}</span>
            <span v-if="report(i)?.badJumps.length" class="lt-small lt-field-error">Không có ô nhịp: {{ report(i)!.badJumps.join(', ') }}</span>
            <span class="cms-toolbar__spacer" />
            <button type="button" class="cms-button cms-button--ghost cms-button--icon" :title="`Xoá lời ${i + 1}`" :aria-label="`Xoá lời ${i + 1}`" @click="removeVerse(i)"><CmsIcon name="delete" :size="14" /></button>
          </div>
          <textarea v-model="song.lyrics.verses[i]" class="cms-input lt-lyrics" rows="5" spellcheck="false" :placeholder="i === 0 ? 'Gõ lời, mỗi chữ cách nhau một dấu cách. Xuống dòng tuỳ ý.' : 'Lời tiếp theo hát trên cùng giai điệu'" />
        </div>
      </div>
      <button type="button" class="cms-button cms-button--ghost lt-add" :disabled="song.lyrics.verses.length >= 12" @click="addVerse"><CmsIcon name="plus" :size="14" /><span>Thêm lời</span></button>
      <p v-if="errors.lyrics" class="lt-field-error">{{ errors.lyrics }}</p>

      <details class="lt-help-box">
        <summary>Cách ghi lời để chữ rơi đúng nốt</summary>
        <p>Mỗi chữ (âm tiết) được đặt lên nốt kế tiếp. Các nốt trong dấu luyến và nốt nối hát chung chữ trước. Khi cần chỉnh:</p>
        <table class="lt-syntax">
          <tbody>
            <tr><td><code>chữ_</code></td><td>kéo dài chữ thêm 1 nốt (<code>chữ__</code>: thêm 2 nốt)</td></tr>
            <tr><td><code>+</code></td><td>bỏ trống 1 nốt (nốt dạo, không hát)</td></tr>
            <tr><td><code>@17</code></td><td>nhảy tới nốt đầu tiên của ô nhịp 17</td></tr>
            <tr><td><code>^chữ</code></td><td>đặt chữ lên cả nốt đang nằm trong dấu luyến/nối</td></tr>
            <tr><td><code>chữ*</code></td><td>ngân chữ cho tới chỗ <code>@</code> tiếp theo</td></tr>
            <tr><td><code>a~b</code></td><td>hai chữ hát chung một nốt</td></tr>
          </tbody>
        </table>
        <p>Xem kết quả ngay ở thẻ “Bản nhạc” hoặc bấm “Xem trước”.</p>
      </details>
    </div>

    <!-- Video -->
    <div v-show="tab === 'video'" class="lt-tab-body">
      <label class="lt-field">
        <span>Link YouTube</span>
        <input :value="song.video ?? ''" class="cms-input cms-input--mono" placeholder="https://www.youtube.com/watch?v=…" @input="setText('video', ($event.target as HTMLInputElement).value)" />
        <small v-if="errors.video" class="lt-field-error">{{ errors.video }}</small>
        <small v-else-if="song.video && !videoId" class="lt-field-error">Không nhận ra link YouTube. Dán link dạng youtube.com/watch?v=… hoặc youtu.be/…</small>
        <small v-else class="cms-muted">Dán link video trình bày bài hát. Để trống thì trang bài hát không có khung video.</small>
      </label>
      <img v-if="videoId" :src="`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`" alt="Ảnh video" class="lt-video-thumb" />
    </div>
  </div>
</template>
