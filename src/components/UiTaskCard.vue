<script setup lang="ts">
import ProgressRing from '@/components/ProgressRing.vue'
import { useLabels } from '@/i18n/labels'

withDefaults(defineProps<{
  areaId: string
  title: string
  progress: number
  progressLabel: string
  danger?: boolean
  clickable?: boolean
  showProgress?: boolean
}>(), {
  danger: false,
  clickable: false,
  showProgress: true
})

const emit = defineEmits<{ click: [] }>()
const { areaIcon, areaStyle } = useLabels()
</script>

<template>
  <div class="ui-task-card" :style="areaStyle(areaId)" :class="{ 'is-clickable': clickable }" @click="clickable && emit('click')">
    <v-icon class="ui-task-card__watermark" :icon="areaIcon(areaId)" size="88" />

    <div class="ui-task-card__badges"><slot name="badges" /></div>
    <div class="ui-task-card__title">{{ title }}</div>
    <div class="ui-task-card__meta"><slot name="meta" /></div>
    <slot name="metaExtra" />

    <div class="ui-task-card__footer">
      <div class="ui-task-card__chips"><slot name="chips" /></div>
      <ProgressRing v-if="showProgress" :value="progress" :label="progressLabel" :danger="danger" />
    </div>

    <slot />
  </div>
</template>
