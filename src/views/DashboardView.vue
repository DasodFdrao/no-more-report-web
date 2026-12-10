<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useOkrStore } from '@/stores/okr'
import type { KeyResult } from '@/types'
import { useLabels } from '@/i18n/labels'
import { krYearOptions } from '@/utils/date'
import KrEditorDialog from '@/components/KrEditorDialog.vue'
import ReviewDialog from '@/components/ReviewDialog.vue'
import UiTaskCard from '@/components/UiTaskCard.vue'
import HeroCard from '@/components/HeroCard.vue'
import ToastSnackbar from '@/components/ToastSnackbar.vue'
import { useToast } from '@/composables/useToast'

const store = useOkrStore()
const router = useRouter()
const { t, status, areaStyle, isDone, isInProgress } = useLabels()
const { toast, toastMessage, notify } = useToast()

const activeYear = computed({
  get: () => store.activeYear,
  set: (value: string | number) => store.setActiveYear(Number(value))
})
// 年份切换与关键结果年份口径一致：[最早已有年份, 当前年 + 1]
const yearOptions = computed(() => krYearOptions(store.years))

const dashboard = computed(() => store.getDashboard(store.activeYear))

const heroStats = computed(() => [
  { label: t('stat.keyResult'), value: dashboard.value.total },
  { label: t('stat.active'), value: dashboard.value.active },
  { label: t('stat.done'), value: dashboard.value.done },
  { label: t('stat.reviewPending'), value: dashboard.value.reviewPending },
  { label: t('stat.taskDone'), value: `${dashboard.value.taskDone}/${dashboard.value.taskTotal}` }
])

function taskCount(kr: KeyResult): number {
  return dashboard.value.krTaskStats[kr.id]?.total || 0
}

function taskDoneCount(kr: KeyResult): number {
  return dashboard.value.krTaskStats[kr.id]?.done || 0
}

function reviewCount(kr: KeyResult): number {
  return store.reviewedCount(kr.id, kr.year)
}

function openCreate(): void {
  const hasArea = Boolean(store.areas.length)
  const hasGoal = Boolean(store.goalsForYear(store.activeYear).length)
  if (!hasArea && !hasGoal) {
    notify(t('keyResult.needBoth'))
    return
  }
  if (!hasArea) {
    notify(t('keyResult.needArea'))
    return
  }
  if (!hasGoal) {
    notify(t('keyResult.needGoal'))
    return
  }
  editingKr.value = null
  krDialog.value = true
}

function openKr(kr: KeyResult): void {
  editingKr.value = kr
  krDialog.value = true
}

function openReview(kr: KeyResult): void {
  reviewKr.value = kr
  reviewDialog.value = true
}

function viewTasks(kr: KeyResult): void {
  router.push({ name: 'task', query: { krId: kr.id, year: String(kr.year) } })
}

const krDialog = ref(false)
const editingKr = ref<KeyResult | null>(null)
const reviewDialog = ref(false)
const reviewKr = ref<KeyResult | null>(null)
</script>

<template>
  <div class="page-shell">
    <HeroCard :title="t('okr.title', { year: dashboard.year })" :subtitle="t('okr.subtitle')" :stats="heroStats">
      <template #title-extra>
        <span class="year-select-label">{{ t('app.year') }}</span>
        <v-select v-model="activeYear" :items="yearOptions" :aria-label="t('app.year')" density="compact" hide-details variant="underlined" class="year-select" style="max-width: 90px" />
      </template>
    </HeroCard>

    <!-- 领域统计卡片 -->
    <div class="section-title">{{ t('okr.areaStats') }}</div>
    <v-row dense>
      <v-col v-for="stat in dashboard.areaStats" :key="stat.areaId" cols="12" sm="6" lg="3">
        <v-card variant="outlined" rounded="lg" class="soft-border pa-3" :style="areaStyle(stat.areaId)">
          <div class="d-flex align-center mb-2">
            <v-icon icon="mdi-circle" :color="stat.color" size="14" class="mr-2" />
            <span class="font-weight-bold">{{ stat.letter }} · {{ stat.area }}</span>
            <v-spacer />
            <span class="text-caption text-medium-emphasis">{{ t('okr.areaDone', { done: stat.done, total: stat.total }) }}</span>
          </div>
        </v-card>
      </v-col>
    </v-row>

    <!-- 按目标分组的关键结果 -->
    <div class="section-title">
      <v-icon icon="mdi-target" size="20" />
      {{ t('stat.keyResult') }}
      <v-spacer />
      <span class="text-caption text-medium-emphasis">{{ t('okr.groupCount', { n: dashboard.total }) }}</span>
      <v-btn color="primary" size="small" variant="flat" prepend-icon="mdi-plus" @click="openCreate">{{ t('keyResult.addTitle') }}</v-btn>
    </div>

    <v-alert v-if="!dashboard.total" type="info" variant="tonal" class="mt-4">
      {{ t('okr.empty', { year: dashboard.year }) }}
    </v-alert>

    <template v-for="group in dashboard.goals" :key="group.goalId">
      <div class="kr-area-title mt-5" :style="areaStyle(group.areaId)">
        <v-icon icon="mdi-flag-outline" :color="group.color" size="18" />
        <span class="font-weight-bold">{{ group.goalCode }} · {{ group.goalName }}</span>
        <span class="text-caption text-medium-emphasis">{{ t('okr.groupCount', { n: group.keyResults.length }) }}</span>
      </div>
      <v-row dense>
        <v-col v-for="kr in group.keyResults" :key="kr.id" cols="12" md="6" xl="4">
          <UiTaskCard
            :area-id="group.areaId"
            :title="kr.name"
            :progress="kr.progress"
            :progress-label="`${kr.progress}%`"
            clickable
            @click="openKr(kr)"
          >
            <template #badges>
              <span class="ui-task-badge" :class="isDone(kr.status) ? 'ui-task-badge--success' : isInProgress(kr.status) ? 'ui-task-badge--recurring' : 'ui-task-badge--once'">{{ status(kr.status) }}</span>
              <span v-if="kr.monthlyReview" class="ui-task-badge ui-task-badge--success">{{ t('keyResult.reviewed') }}</span>
              <span v-else class="ui-task-badge ui-task-badge--danger">{{ t('keyResult.reviewPending') }}</span>
            </template>
            <template #meta>
              <v-icon icon="mdi-target" size="13" /> {{ kr.code }}
            </template>
            <template #chips>
              <span class="ui-task-chip ui-task-chip--project">{{ t('okr.taskDone', { done: taskDoneCount(kr), total: taskCount(kr) }) }}</span>
              <span class="ui-task-chip ui-task-chip--project">{{ t('okr.reviewCount', { n: reviewCount(kr) }) }}</span>
            </template>
            <div class="d-flex flex-wrap ga-2 mt-3" @click.stop>
              <v-btn size="x-small" color="primary" variant="tonal" @click="viewTasks(kr)">{{ t('okr.viewTasks') }}</v-btn>
              <v-btn size="x-small" variant="text" @click="openReview(kr)">{{ t('okr.openReview') }}</v-btn>
            </div>
          </UiTaskCard>
        </v-col>
      </v-row>
    </template>

    <KrEditorDialog v-model="krDialog" :year="store.activeYear" :key-result="editingKr" @saved="notify(t('toast.saved'))" />
    <ReviewDialog v-model="reviewDialog" :year="store.activeYear" :key-result="reviewKr" @saved="notify(t('toast.reviewSaved'))" />
    <ToastSnackbar v-model="toast" :message="toastMessage" />
  </div>
</template>
