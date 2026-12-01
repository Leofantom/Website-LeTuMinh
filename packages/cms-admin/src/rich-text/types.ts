import type { Component } from 'vue'

/**
 * Props received by the adapter editor component:
 *   modelValue: string (HTML) · disabled?: boolean · placeholder?: string
 *   uploadImage?: (file: File) => Promise<string>  — returns the image URL to insert
 * Emits: `update:modelValue` (new HTML).
 */
export interface RichTextEditorAdapter {
  name: string
  component: Component
}
