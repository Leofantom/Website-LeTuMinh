import { ref } from 'vue'

/** Returns a new array with item `from` moved to `to`. Out-of-range indexes return an unchanged copy. */
export const moveItem = <T>(items: readonly T[], from: number, to: number): T[] => {
  const copy = [...items]
  if (from === to || from < 0 || to < 0 || from >= copy.length || to >= copy.length) return copy
  const [item] = copy.splice(from, 1)
  copy.splice(to, 0, item as T)
  return copy
}

/** HTML5 drag-and-drop plus up/down buttons (keyboard accessible). The component handles `onMove(from, to)`. */
export const useReorder = (onMove: (from: number, to: number) => void) => {
  const dragging = ref<number | null>(null)
  const over = ref<number | null>(null)
  return {
    dragging,
    over,
    dragProps: (index: number) => ({
      draggable: true,
      onDragstart: (event: DragEvent) => {
        dragging.value = index
        event.dataTransfer?.setData('text/plain', String(index))
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
      },
      onDragover: (event: DragEvent) => {
        event.preventDefault()
        over.value = index
      },
      onDragleave: () => {
        if (over.value === index) over.value = null
      },
      onDrop: (event: DragEvent) => {
        event.preventDefault()
        const from = dragging.value
        dragging.value = null
        over.value = null
        if (from !== null && from !== index) onMove(from, index)
      },
      onDragend: () => {
        dragging.value = null
        over.value = null
      },
    }),
    moveUp: (index: number) => index > 0 && onMove(index, index - 1),
    moveDown: (index: number, length: number) => index < length - 1 && onMove(index, index + 1),
  }
}
