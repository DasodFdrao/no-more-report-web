<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  value: number
  label: string
  color?: string
  danger?: boolean
}>(), {
  color: 'var(--area-color, #64748b)',
  danger: false
})

const circumference = 2 * Math.PI * 17
const dash = computed(() => `${(Math.min(100, Math.max(0, props.value)) / 100) * circumference} ${circumference}`)
const stroke = computed(() => props.danger ? '#d8485e' : props.color)
</script>

<template>
  <svg class="ui-task-progress" viewBox="0 0 44 44" role="img" :aria-label="`${label} ${value}%`">
    <circle cx="22" cy="22" r="17" fill="none" stroke="#ece9f0" stroke-width="4" />
    <circle
      cx="22" cy="22" r="17" fill="none"
      :stroke="stroke"
      stroke-width="4" stroke-linecap="round"
      :stroke-dasharray="dash"
      transform="rotate(-90 22 22)"
    />
    <text x="22" y="26" text-anchor="middle" font-size="11" font-weight="700" fill="#1f2333">{{ label }}</text>
  </svg>
</template>
