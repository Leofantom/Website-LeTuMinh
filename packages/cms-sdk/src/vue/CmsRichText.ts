import { computed, defineComponent, h } from 'vue'
import { sanitizeForRender } from '../sanitize-for-render'

/** Renders rich text HTML after client-side re-sanitization. */
export const CmsRichText = defineComponent({
  name: 'CmsRichText',
  props: {
    html: { type: String, default: '' },
    tag: { type: String, default: 'div' },
  },
  setup(props) {
    const safe = computed(() => sanitizeForRender(props.html))
    return () => h(props.tag, { innerHTML: safe.value })
  },
})
