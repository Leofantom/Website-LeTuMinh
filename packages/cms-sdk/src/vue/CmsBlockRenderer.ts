import type { PublicCmsBlock } from '@mini-cms/contracts'
import { defineComponent, h, type Component, type PropType } from 'vue'

/**
 * Renders blocks through a `blockType → component` map.
 * Each component receives the props `block`, `locale`, `fallbackLocale`.
 */
export const CmsBlockRenderer = defineComponent({
  name: 'CmsBlockRenderer',
  props: {
    blocks: { type: Array as PropType<PublicCmsBlock[]>, required: true },
    components: { type: Object as PropType<Record<string, Component>>, required: true },
    locale: { type: String, required: true },
    fallbackLocale: { type: String, default: undefined },
    /** Component used when a blockType has no component; omitted → the block is skipped. */
    fallback: { type: [Object, Function] as PropType<Component>, default: undefined },
  },
  setup(props) {
    return () =>
      props.blocks.map((block) => {
        const component = props.components[block.blockType] ?? props.fallback
        if (!component) {
          console.warn(`[mini-cms] Chưa có component cho blockType "${block.blockType}" (blockKey "${block.blockKey}")`)
          return null
        }
        return h(component, {
          key: block.blockKey,
          block,
          locale: props.locale,
          fallbackLocale: props.fallbackLocale,
        })
      })
  },
})
