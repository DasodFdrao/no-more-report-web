<script setup lang="ts">
import { computed } from 'vue'
import ProgressRing from '@/components/ProgressRing.vue'
import { useLabels } from '@/i18n/labels'
import type { CardMenuItem } from '@/types'

const props = withDefaults(defineProps<{
  area: string
  title: string
  progress: number
  progressLabel: string
  danger?: boolean
  clickable?: boolean
  menuItems?: CardMenuItem[]
}>(), {
  danger: false,
  clickable: false,
  menuItems: () => []
})

const emit = defineEmits<{ clickTitle: [] }>()
const { t, areaIcon, areaStyle } = useLabels()
const visibleMenuItems = computed(() => props.menuItems.filter((item) => item.visible !== false))
</script>

<template>
  <div class="ui-task-card" :style="areaStyle(area)">
    <v-icon class="ui-task-card__watermark" :icon="areaIcon(area)" size="88" />

    <v-menu v-if="visibleMenuItems.length" location="bottom end">
      <template #activator="{ props: activatorProps }">
        <v-btn
          v-bind="activatorProps"
          class="ui-task-menu"
          icon="mdi-dots-horizontal"
          size="x-small"
          variant="text"
          color="grey-darken-1"
          :aria-label="t('common.operation', { name: title })"
        />
      </template>
      <v-list density="compact" min-width="150">
        <v-list-item
          v-for="item in visibleMenuItems"
          :key="item.title"
          :title="item.title"
          :prepend-icon="item.icon"
          :color="item.color"
          @click="item.action"
        />
      </v-list>
    </v-menu>

    <div class="ui-task-card__badges"><slot name="badges" /></div>
    <div class="ui-task-card__title" @click="clickable && emit('clickTitle')">{{ title }}</div>
    <div class="ui-task-card__meta"><slot name="meta" /></div>
    <slot name="metaExtra" />

    <div class="ui-task-card__footer">
      <div class="ui-task-card__chips"><slot name="chips" /></div>
      <ProgressRing :value="progress" :label="progressLabel" :danger="danger" />
    </div>

    <slot />
  </div>
</template>
