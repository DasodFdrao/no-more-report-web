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
      @click="emit('toggle', { index, done: !item.done })"
    >
      <input type="checkbox" :checked="item.done" class="mr-2" @click.stop />
      <span>{{ item.text }}</span>
    </div>
  </div>
</template>
