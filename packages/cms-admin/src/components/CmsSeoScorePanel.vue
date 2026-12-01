<script setup lang="ts">
import type { SeoResult } from '@mini-cms/contracts'
import { computed, ref } from 'vue'
import { useCmsAdmin } from '../plugin'
import CmsIcon from './CmsIcon.vue'

const props = withDefaults(
  defineProps<{
    result: SeoResult
    defaultExpanded?: boolean
  }>(),
  { defaultExpanded: false },
)

const { t } = useCmsAdmin()
const isExpanded = ref(props.defaultExpanded)

const boxModifier = computed(() => {
  if (props.result.score >= 8.5) return 'cms-seo-box--good'
  if (props.result.score >= 5.0) return 'cms-seo-box--warning'
  return 'cms-seo-box--bad'
})

const emotionIcon = computed(() => {
  if (props.result.score === 10) return '👑'
  if (props.result.score >= 8.5) return '🚀'
  if (props.result.score >= 5.0) return '🤔'
  return '🤦‍♂️'
})
</script>

<template>
  <aside class="cms-seo-panel">
    <div :class="['cms-seo-box', boxModifier]">
      <div class="cms-seo-score-col">
        <span class="cms-seo-score-label">{{ t('seoScoreLabel') }}</span>
        <span class="cms-seo-score-value">{{ result.score }}</span>
      </div>
      <div class="cms-seo-remark-wrap">
        <div class="cms-seo-emoji" aria-hidden="true">{{ emotionIcon }}</div>
        <p class="cms-seo-remark-text">{{ result.remark.text }}</p>
      </div>
    </div>

    <div>
      <button
        type="button"
        data-test="seo-details-toggle"
        class="cms-seo-details-toggle"
        :aria-expanded="isExpanded"
        @click="isExpanded = !isExpanded"
      >
        <span style="display: inline-flex; align-items: center; gap: 8px">
          <span style="text-transform: uppercase; letter-spacing: 0.04em">{{ t('seoDetailsToggle') }}</span>
          <span v-if="!result.noData" class="cms-seo-counts">
            <span class="cms-seo-dot--good">● {{ result.goodChecks.length }}</span>
            <span class="cms-seo-dot--warning">● {{ result.warningChecks.length }}</span>
            <span class="cms-seo-dot--bad">● {{ result.badChecks.length }}</span>
          </span>
        </span>
        <CmsIcon :name="isExpanded ? 'arrow-up' : 'chevron-down'" :size="14" />
      </button>

      <div v-show="isExpanded" data-test="seo-details-section" class="cms-seo-details" style="margin-top: 10px">
        <p v-if="result.noData" class="cms-muted" style="text-align: center; padding: 12px 0; margin: 0">
          {{ t('seoNoData') }}
        </p>

        <template v-else>
          <div v-if="result.goodChecks.length" class="cms-seo-group cms-seo-group--good">
            <h5><span class="cms-seo-dot--good">●</span> {{ t('seoGroupGood') }}</h5>
            <ul>
              <li v-for="item in result.goodChecks" :key="item.id">
                <span class="cms-seo-dot--good">●</span>
                <span>{{ item.message }}</span>
              </li>
            </ul>
          </div>

          <div v-if="result.warningChecks.length" class="cms-seo-group cms-seo-group--warning">
            <h5><span class="cms-seo-dot--warning">●</span> {{ t('seoGroupWarning') }}</h5>
            <ul>
              <li v-for="item in result.warningChecks" :key="item.id">
                <span class="cms-seo-dot--warning">●</span>
                <span>{{ item.message }}</span>
              </li>
            </ul>
          </div>

          <div v-if="result.badChecks.length" class="cms-seo-group cms-seo-group--bad">
            <h5><span class="cms-seo-dot--bad">●</span> {{ t('seoGroupBad') }}</h5>
            <ul>
              <li v-for="item in result.badChecks" :key="item.id">
                <span class="cms-seo-dot--bad">●</span>
                <span>{{ item.message }}</span>
              </li>
            </ul>
          </div>
        </template>
      </div>
    </div>

    <div class="cms-seo-stats">
      <div class="cms-seo-stat">
        <span class="cms-seo-stat__label">{{ t('seoStatWords') }}</span>
        <span class="cms-seo-stat__value">{{ result.stats.wordCount }}</span>
      </div>
      <div class="cms-seo-stat">
        <span class="cms-seo-stat__label">{{ t('seoStatDensity') }}</span>
        <span class="cms-seo-stat__value">{{ result.stats.keywordDensity }}%</span>
      </div>
      <div class="cms-seo-stat">
        <span class="cms-seo-stat__label">{{ t('seoStatHeadings') }}</span>
        <span class="cms-seo-stat__value">{{ result.stats.headingCount }}</span>
      </div>
      <div class="cms-seo-stat">
        <span class="cms-seo-stat__label">{{ t('seoStatImages') }}</span>
        <span class="cms-seo-stat__value">{{ result.stats.imageCount }}</span>
      </div>
      <div class="cms-seo-stat">
        <span class="cms-seo-stat__label">{{ t('seoStatLinks') }}</span>
        <span class="cms-seo-stat__value">{{ result.stats.linkCount }}</span>
      </div>
    </div>
  </aside>
</template>
