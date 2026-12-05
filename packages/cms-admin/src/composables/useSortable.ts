import { computed, onBeforeUnmount, ref } from 'vue'
import { moveItem } from './useReorder'

/**
 * Drag-to-reorder by a handle, with the new order kept as a draft until saved.
 * Rows move live while dragging; `dirty` tells when the draft differs from the source.
 * The handle is a button: focus it and press ↑ / ↓ to move the row with the keyboard.
 */
export const useSortable = <T>(source: () => readonly T[], keyOf: (item: T) => string) => {
  const draft = ref<string[] | null>(null)
  const dragging = ref<string | null>(null)
  const armed = ref<string | null>(null)

  const items = computed<T[]>(() => {
    const list = source()
    if (!draft.value) return [...list]
    const byKey = new Map(list.map((item) => [keyOf(item), item]))
    const ordered = draft.value.map((k) => byKey.get(k)).filter((x): x is T => x !== undefined)
    // Items added to the source while a draft exists go to the end.
    for (const item of list) if (!draft.value.includes(keyOf(item))) ordered.push(item)
    return ordered
  })
  const dirty = computed(() => {
    if (!draft.value) return false
    const keys = source().map(keyOf)
    return items.value.some((item, i) => keyOf(item) !== keys[i])
  })

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.value.length || from === to) return
    draft.value = moveItem(items.value.map(keyOf), from, to)
  }

  const disarm = () => (armed.value = null)
  window.addEventListener('mouseup', disarm)
  onBeforeUnmount(() => window.removeEventListener('mouseup', disarm))

  const handleProps = (item: T) => {
    const key = keyOf(item)
    return {
      type: 'button' as const,
      class: 'cms-drag-handle',
      title: 'Kéo để đổi thứ tự (hoặc bấm vào rồi dùng phím ↑ ↓)',
      'aria-label': 'Đổi thứ tự',
      onMousedown: () => (armed.value = key),
      onKeydown: (event: KeyboardEvent) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        event.preventDefault()
        const index = items.value.findIndex((x) => keyOf(x) === key)
        move(index, index + (event.key === 'ArrowUp' ? -1 : 1))
        const target = event.currentTarget as HTMLElement
        requestAnimationFrame(() => target.focus())
      },
    }
  }

  const rowProps = (item: T) => {
    const key = keyOf(item)
    return {
      draggable: armed.value === key,
      class: { 'cms-row--dragging': dragging.value === key },
      onDragstart: (event: DragEvent) => {
        if (armed.value !== key) {
          event.preventDefault()
          return
        }
        dragging.value = key
        event.dataTransfer?.setData('text/plain', key)
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
      },
      onDragover: (event: DragEvent) => {
        if (dragging.value === null) return
        event.preventDefault()
        if (dragging.value === key) return
        const keys = items.value.map(keyOf)
        move(keys.indexOf(dragging.value), keys.indexOf(key))
      },
      onDrop: (event: DragEvent) => event.preventDefault(),
      onDragend: () => {
        dragging.value = null
        armed.value = null
      },
    }
  }

  return {
    items,
    dirty,
    dragging,
    handleProps,
    rowProps,
    move,
    /** Drops the unsaved order. */
    reset: () => (draft.value = null),
  }
}
