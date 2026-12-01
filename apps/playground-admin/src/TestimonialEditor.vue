<script setup lang="ts">
import { CmsImageField, CmsLocalizedInput } from '@mini-cms/admin'

/**
 * Example of a CUSTOM editor for the project-specific "testimonial" content type (replaces the generated form).
 * Registered via: createCmsAdmin({ editors: { testimonial: TestimonialEditor } }).
 */
interface Testimonial {
  quote?: Record<string, string>
  author?: string
  rating?: number
  avatarKey?: string
}

const props = defineProps<{ modelValue: Testimonial; locales: string[] }>()
const emit = defineEmits<{ 'update:modelValue': [value: Testimonial] }>()
const set = <K extends keyof Testimonial>(key: K, value: Testimonial[K]) => emit('update:modelValue', { ...props.modelValue, [key]: value })
</script>

<template>
  <div class="cms-form">
    <div class="cms-field">
      <label class="cms-field__label">Nội dung cảm nhận *</label>
      <CmsLocalizedInput :model-value="modelValue.quote" :locales="locales" :max-length="500" multiline required @update:model-value="set('quote', $event)" />
    </div>
    <div class="cms-field">
      <label class="cms-field__label">Tên khách hàng *</label>
      <input class="cms-input" :value="modelValue.author ?? ''" @input="set('author', ($event.target as HTMLInputElement).value)" />
    </div>
    <div class="cms-field">
      <label class="cms-field__label">Số sao</label>
      <div>
        <button v-for="n in 5" :key="n" type="button" class="cms-button cms-button--ghost" :aria-pressed="(modelValue.rating ?? 0) >= n" @click="set('rating', n)">
          {{ (modelValue.rating ?? 0) >= n ? '★' : '☆' }}
        </button>
      </div>
    </div>
    <div class="cms-field">
      <label class="cms-field__label">Ảnh đại diện</label>
      <CmsImageField :model-value="modelValue.avatarKey" preset="thumbnail" @update:model-value="set('avatarKey', $event)" />
    </div>
  </div>
</template>
