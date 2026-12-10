<script setup lang="ts">
defineProps<{
  title: string
  subtitle: string
  stats?: { label: string; value: string | number }[]
}>()
</script>

<template>
  <section class="hero-card">
    <div class="d-flex flex-wrap align-center justify-space-between ga-4">
      <div>
        <div class="d-flex align-center ga-3">
          <h1>{{ title }}</h1>
          <slot name="title-extra" />
        </div>
        <p class="hero-sub mb-0">{{ subtitle }}</p>
      </div>
      <div v-if="stats?.length" class="d-flex flex-wrap ga-5">
        <div v-for="stat in stats" :key="stat.label" class="text-center">
          <div class="hero-stat-value">{{ stat.value }}</div>
          <div class="hero-stat-label">{{ stat.label }}</div>
        </div>
      </div>
    </div>
    <slot name="extra" />
  </section>
</template>
