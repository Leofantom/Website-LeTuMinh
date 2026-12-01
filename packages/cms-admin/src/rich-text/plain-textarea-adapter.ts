import { defineComponent, h } from 'vue'
import type { RichTextEditorAdapter } from './types'

/** Minimal editor: an HTML textarea. Used when TinyMCE is not installed, and in tests. */
export const plainTextareaAdapter = (): RichTextEditorAdapter => ({
  name: 'textarea',
  component: defineComponent({
    name: 'CmsPlainTextarea',
    props: {
      modelValue: { type: String, default: '' },
      disabled: { type: Boolean, default: false },
      placeholder: { type: String, default: '' },
    },
    emits: ['update:modelValue'],
    setup(props, { emit }) {
      return () =>
        h('textarea', {
          class: 'cms-input cms-richtext-textarea',
          rows: 8,
          value: props.modelValue,
          disabled: props.disabled,
          placeholder: props.placeholder,
          onInput: (e: Event) => emit('update:modelValue', (e.target as HTMLTextAreaElement).value),
        })
    },
  }),
})
