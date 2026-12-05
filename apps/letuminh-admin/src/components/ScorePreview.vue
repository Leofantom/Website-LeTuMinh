<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { loadOsmd } from '../library/score'

const props = defineProps<{ xml: string }>()
const box = ref<HTMLDivElement | null>(null)
const status = ref('Đang vẽ bản nhạc…')

interface Osmd {
  load(xml: string): Promise<void>
  render(): void
  zoom: number
  clear(): void
}
let osmd: Osmd | null = null
let seq = 0

const draw = async () => {
  const mine = ++seq
  status.value = 'Đang vẽ bản nhạc…'
  try {
    await loadOsmd()
    if (!box.value || mine !== seq) return
    const lib = (window as unknown as { opensheetmusicdisplay: { OpenSheetMusicDisplay: new (el: HTMLElement, o: object) => Osmd } }).opensheetmusicdisplay
    osmd ??= new lib.OpenSheetMusicDisplay(box.value, {
      backend: 'svg',
      autoResize: true,
      drawTitle: false,
      drawSubtitle: false,
      drawComposer: false,
      drawLyricist: false,
      drawCredits: false,
      drawPartNames: false,
    })
    await osmd.load(props.xml)
    if (mine !== seq) return
    osmd.zoom = Math.max(0.55, Math.min(0.9, box.value.clientWidth / 900))
    osmd.render()
    status.value = ''
  } catch (e) {
    if (mine === seq) status.value = `Không vẽ được bản nhạc: ${(e as Error).message}`
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(
  () => props.xml,
  () => {
    clearTimeout(timer)
    timer = setTimeout(draw, 500)
  },
)
onMounted(draw)
onBeforeUnmount(() => {
  seq++
  clearTimeout(timer)
})
</script>

<template>
  <div class="lt-score">
    <p v-if="status" class="cms-muted lt-score__status">{{ status }}</p>
    <div ref="box" class="lt-score__sheet" />
  </div>
</template>
