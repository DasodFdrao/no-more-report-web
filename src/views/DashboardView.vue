<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useOkrStore } from '@/stores/okr'
import type { CardMenuItem, Kr } from '@/types'
import { useLabels } from '@/i18n/labels'
import KrEditorDialog from '@/components/KrEditorDialog.vue'
import ReviewDialog from '@/components/ReviewDialog.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import UiTaskCard from '@/components/UiTaskCard.vue'
import HeroCard from '@/components/HeroCard.vue'
import ToastSnackbar from '@/components/ToastSnackbar.vue'
import { useToast } from '@/composables/useToast'

const store = useOkrStore()
const router = useRouter()
const { t, area, areaIcon, areaColor, areaStyle, krStatus, isDone, isInProgress } = useLabels()

const activeYear = computed({
  get: () => store.activeYear,
  set: (value: string | number) => store.setActiveYear(Number(value))
})

const dashboard = computed(() => store.getDashboard(store.activeYear))
const goals = computed(() => store.goalsForYear(store.activeYear))

// 关键结果按领域分组：沿用 store 领域顺序，未归属领域的 KR 落到兜底组
const krAreaGroups = computed(() => {
  const all = dashboard.value.goals.flatMap((group) => group.items)
  const groups = store.areas.map((item) => ({
    area: item.name,
    items: all.filter((kr) => kr.area === item.name)
  }))
  const configured = new Set(store.areas.map((item) => item.name))
  const others = all.filter((kr) => !configured.has(kr.area))
  if (others.length) groups.push({ area: '', items: others })
  return groups.filter((group) => group.items.length)
})
const heroStats = computed(() => [
  { label: t('stat.kr'), value: String(dashboard.value.total) },
  { label: t('stat.active'), value: String(dashboard.value.active) },
  { label: t('stat.done'), value: String(dashboard.value.done) },
  { label: t('stat.reviewPending'), value: String(dashboard.value.reviewPending) },
  { label: t('stat.taskDone'), value: `${dashboard.value.taskDone}/${dashboard.value.taskTotal}` }
])

const { toast, toastMessage, notify } = useToast()

const krDialog = ref(false)
const editingKr = ref<Kr | null>(null)
const reviewDialog = ref(false)
const reviewKr = ref<Kr | null>(null)
const progressDialog = ref(false)
const progressKr = ref<Kr | null>(null)
const progressValue = ref(0)

const confirmState = reactive({
  open: false,
  title: '',
  message: '',
  action: (): void => {}
})

function openKrDialog(kr: Kr | null = null): void {
  editingKr.value = kr
  krDialog.value = true
}

function openReview(kr: Kr): void {
  reviewKr.value = kr
  reviewDialog.value = true
}

function openTasks(kr: Kr): void {
  router.push({ name: 'tasks', query: { krId: kr.id } })
}

function openProgress(kr: Kr): void {
  progressKr.value = kr
  progressValue.value = Number(kr.progress || 0)
  progressDialog.value = true
}

function saveProgress(): void {
  if (!progressKr.value) return
  store.setKrProgress(progressKr.value.id, progressValue.value)
  progressDialog.value = false
  notify(t('toast.progressUpdated'))
}

function toggleReview(kr: Kr): void {
  store.toggleReviewFlag(kr.id)
  notify(kr.monthlyReview ? t('toast.markPending') : t('toast.markReviewed'))
}

function askDeleteKr(kr: Kr): void {
  confirmState.title = t('dashboard.confirmTitle')
  confirmState.message = t('dashboard.confirmMessage', { name: kr.name })
  confirmState.action = () => {
    store.deleteKr(kr.id)
    notify(t('toast.krDeleted'))
  }
  confirmState.open = true
}

function runConfirm(): void {
  confirmState.action()
  confirmState.action = () => {}
}

function krMenuItems(kr: Kr): CardMenuItem[] {
  return [
    { title: t('dashboard.menu.progress'), icon: 'mdi-progress-clock', action: () => openProgress(kr) },
    { title: t('dashboard.menu.status'), icon: 'mdi-sync', action: () => store.cycleKrStatus(kr.id) },
    { title: t('dashboard.menu.review'), icon: 'mdi-note-text-outline', action: () => openReview(kr) },
    { title: t('dashboard.menu.tasks'), icon: 'mdi-view-list-outline', action: () => openTasks(kr) },
    { title: t('dashboard.menu.edit'), icon: 'mdi-pencil-outline', action: () => openKrDialog(kr) },
    { title: t('dashboard.menu.delete'), icon: 'mdi-delete-outline', color: 'error', action: () => askDeleteKr(kr) }
  ]
}

function reviewedCount(kr: Kr): number {
  return store.reviewedCount(kr.year, kr.id)
}

function taskCount(kr: Kr): number {
  return store.getKrTasks(kr.id).length
}
</script>

<template>
  <div class="page-shell">
    <HeroCard :title="t('dashboard.title', { year: dashboard.year })" :subtitle="t('dashboard.subtitle')" :stats="heroStats">
      <template #title-extra>
        <span class="year-select-label">{{ t('app.year') }}</span>
        <v-select
          v-model="activeYear"
          :items="store.years"
          :aria-label="t('app.year')"
          density="compact"
          hide-details
          variant="underlined"
          class="year-select"
          style="max-width: 90px"
        />
      </template>
      <template #extra>
        <div class="d-flex align-center ga-3 mt-5">
          <span class="text-caption">{{ t('dashboard.overallProgress') }}</span>
          <v-progress-linear
            :model-value="dashboard.overall"
            color="white"
            bg-color="white"
            bg-opacity="0.25"
            height="8"
            rounded
            class="flex-grow-1"
          />
          <span class="text-caption font-weight-bold">{{ dashboard.overall }}%</span>
        </div>
      </template>
    </HeroCard>

    <div class="section-title">{{ t('dashboard.areaProgress') }}</div>
    <v-row dense>
      <v-col v-for="stat in dashboard.areaStats" :key="stat.area" cols="12" sm="6" lg="3">
        <v-card variant="outlined" rounded="lg" class="soft-border pa-3" :style="areaStyle(stat.area)">
          <div class="d-flex align-center mb-2">
            <v-icon icon="mdi-circle" :color="areaColor(stat.area)" size="14" class="mr-2" />
            <span class="font-weight-bold">{{ area(stat.area) }}</span>
            <v-spacer />
            <span class="text-caption text-medium-emphasis">{{ t('dashboard.areaDone', { done: stat.done, total: stat.total }) }}</span>
          </div>
          <v-progress-linear :model-value="stat.progress" :color="areaColor(stat.area)" height="7" rounded />
          <div class="text-caption text-medium-emphasis mt-2">
            {{ t('dashboard.areaDetail', { active: stat.active, progress: stat.progress }) }}
          </div>
        </v-card>
      </v-col>
    </v-row>

    <div class="section-title">
      <v-icon icon="mdi-target" size="20" />
      {{ t('stat.kr') }}
      <v-spacer />
      <span class="text-caption text-medium-emphasis">{{ t('dashboard.krTotal', { n: dashboard.total }) }}</span>
      <v-btn color="primary" size="small" variant="flat" prepend-icon="mdi-plus" @click="openKrDialog()">{{ t('kr.addTitle') }}</v-btn>
    </div>

    <template v-for="group in krAreaGroups" :key="group.area || '__ungrouped__'">
      <div class="kr-area-title mt-5" :style="group.area ? areaStyle(group.area) : undefined">
        <v-icon :icon="group.area ? areaIcon(group.area) : 'mdi-shape-outline'" :color="group.area ? areaColor(group.area) : undefined" size="18" />
        <span class="font-weight-bold">{{ group.area ? area(group.area) : t('kr.ungrouped') }}</span>
        <span class="text-caption text-medium-emphasis">{{ t('dashboard.groupCount', { n: group.items.length }) }}</span>
      </div>
      <v-row dense>
        <v-col v-for="kr in group.items" :key="kr.id" cols="12" md="6" xl="4">
          <UiTaskCard
            :area="kr.area"
            :title="kr.name"
            :progress="kr.progress"
            :progress-label="`${kr.progress}%`"
            :menu-items="krMenuItems(kr)"
          >
            <template #badges>
              <span
                class="ui-task-badge"
                :class="isDone(kr.status) ? 'ui-task-badge--success' : isInProgress(kr.status) ? 'ui-task-badge--recurring' : 'ui-task-badge--once'"
              >
                {{ krStatus(kr.status) }}
              </span>
              <span v-if="kr.monthlyReview" class="ui-task-badge ui-task-badge--success">{{ t('kr.reviewed') }}</span>
              <span v-else class="ui-task-badge ui-task-badge--danger">{{ t('kr.reviewPending') }}</span>
            </template>

            <template #meta>
              <v-icon icon="mdi-target" size="13" />
              {{ kr.goalId || t('kr.ungrouped') }} · {{ kr.krNo || 'KR' }} · {{ kr.goalName }}
            </template>

            <template #chips>
              <span class="ui-task-chip">{{ area(kr.area) }}</span>
              <span class="ui-task-chip ui-task-chip--project">{{ t('dashboard.taskCount', { n: taskCount(kr) }) }}</span>
              <span class="ui-task-chip ui-task-chip--project">{{ t('dashboard.reviewCount', { n: reviewedCount(kr) }) }}</span>
            </template>
          </UiTaskCard>
        </v-col>
      </v-row>
    </template>

    <v-alert v-if="!dashboard.total" type="info" variant="tonal" class="mt-6">
      {{ t('dashboard.empty', { year: dashboard.year }) }}
    </v-alert>

    <KrEditorDialog
      v-model="krDialog"
      :year="store.activeYear"
      :kr="editingKr"
      :goals="goals"
      @saved="notify(t('toast.krSaved'))"
    />
    <ReviewDialog v-model="reviewDialog" :year="store.activeYear" :kr="reviewKr" @saved="notify(t('toast.reviewSaved'))" />
    <ConfirmDialog
      v-model="confirmState.open"
      :title="confirmState.title"
      :message="confirmState.message"
      :confirm-text="t('common.delete')"
      danger
      @confirm="runConfirm"
    />

    <v-dialog v-model="progressDialog" max-width="380">
      <v-card rounded="lg">
        <v-card-title>{{ t('dashboard.progressTitle') }}</v-card-title>
        <v-card-text>
          <v-text-field v-model.number="progressValue" :label="t('dashboard.progressLabel')" type="number" min="0" max="100" autofocus />
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn variant="text" @click="progressDialog = false">{{ t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" @click="saveProgress">{{ t('common.ok') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <ToastSnackbar v-model="toast" :message="toastMessage" />
  </div>
</template>
