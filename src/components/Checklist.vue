<script setup lang="ts">
import type { ChecklistItem } from '@/types'

defineProps<{ items: ChecklistItem[] }>()
const emit = defineEmits<{ toggle: [payload: { index: number; done: boolean }] }>()
</script>

<template>
  <div v-if="items.length" class="mt-2">
    <div
      v-for="(item, index) in items"
      :key="index"
      class="check-item text-caption"
      :class="{ 'is-done': item.done }"
      @click.stop="emit('toggle', { index, done: !item.done })"
    >
      <!-- 复选框纯展示，不接收指针事件，勾选状态完全由数据驱动，避免多次点击时 DOM 与数据脱节 -->
      <input type="checkbox" :checked="item.done" class="mr-2" tabindex="-1" aria-hidden="true" />
      <span>{{ item.text }}</span>
    </div>
  </div>
</template>
