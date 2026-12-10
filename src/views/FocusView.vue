<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useOkrStore } from '@/stores/okr'
import type { KeyResult, TaskWithContext } from '@/types'
import { isLastTwoDaysOfMonth, isOverdue, todayISO } from '@/utils/date'
import { isHighPriority, checklistStat } from '@/utils/area'
import { useLabels } from '@/i18n/labels'
import TaskEditorDialog from '@/components/TaskEditorDialog.vue'
import KrEditorDialog from '@/components/KrEditorDialog.vue'
import ReviewDialog from '@/components/ReviewDialog.vue'
import UiTaskCard from '@/components/UiTaskCard.vue'
import Checklist from '@/components/Checklist.vue'
import HeroCard from '@/components/HeroCard.vue'
import ToastSnackbar from '@/components/ToastSnackbar.vue'
import { useToast } from '@/composables/useToast'

const store = useOkrStore()
const router = useRouter()
const { t, status, taskTypeBadge, ruleLabel, isRecurring } = useLabels()
const { toast, toastMessage, notify } = useToast()

const now = new Date()
const today = todayISO()
const currentMonth = now.getMonth() + 1
const monthEnd = isLastTwoDaysOfMonth(now)

const allFocusTasks = computed(() => store.getFocusTasks(today))
const specialTasks = computed(() => allFocusTasks.value.filter((task) => task.type === '专项任务'))
const recurringTasks = computed(() => allFocusTasks.value.filter((task) => task.type === '循环任务'))
// 聚焦页编辑任务时只可选当年的关键结果，与看板保持一致（P1-10）
const yearKeyResults = computed(() => store.keyResults.filter((kr) => kr.year === store.activeYear))
const reviewKrs = computed(() => store.getMonthEndReviewKrs(store.activeYear, now))
const nextGoalKrs = computed(() => store.getNextGoalKrs(store.activeYear, now))

const heroStats = computed(() => [
  { label: t('stat.todayTasks'), value: allFocusTasks.value.length },
  { label: t('stat.reviewPending'), value: monthEnd ? reviewKrs.value.length : 0 },
  { label: t('stat.nextGoal'), value: monthEnd ? nextGoalKrs.value.length : 0 }
])

const taskDialog = ref(false)
const editingTask = ref<TaskWithContext | null>(null)
const krDialog = ref(false)
const editingKr = ref<KeyResult | null>(null)
const reviewDialog = ref(false)
const reviewKr = ref<KeyResult | null>(null)
const reviewMonth = ref(currentMonth)

function openTask(task: TaskWithContext): void {
  editingTask.value = task
  taskDialog.value = true
}

function markDone(task: TaskWithContext): void {
  store.setTaskStatus(task.id, '已完成')
  notify(task.type === '循环任务' ? t('toast.recurringRefreshed') : t('toast.statusUpdated'))
}

function openReview(kr: KeyResult, month = currentMonth): void {
  reviewKr.value = kr
  reviewMonth.value = month
  reviewDialog.value = true
}

function openKr(kr: KeyResult): void {
  editingKr.value = kr
  krDialog.value = true
}

function viewKrTasks(kr: KeyResult): void {
  router.push({ name: 'task', query: { krId: kr.id } })
}
</script>

<template>
  <div class="page-shell">
    <HeroCard :title="t('nav.focus')" :subtitle="t('focus.subtitle', { date: today })" :stats="heroStats" />

    <!-- 专项任务组 -->
    <div class="section-title">
      <v-icon icon="mdi-checkbox-marked-circle-outline" />
      {{ t('focus.specialGroup') }}
      <v-spacer />
      <span class="text-caption text-medium-emphasis">{{ t('focus.todayTasksHint') }}</span>
    </div>
    <v-alert v-if="!specialTasks.length" type="info" variant="tonal">{{ t('focus.emptyGroup') }}</v-alert>
    <v-row v-else dense>
      <v-col v-for="task in specialTasks" :key="task.id" cols="12" md="6">
        <UiTaskCard
          :area-id="task.areaId"
          :title="task.title"
          :progress="checklistStat(task).total ? checklistStat(task).percent : task.progress"
          :progress-label="checklistStat(task).total ? `${checklistStat(task).done}/${checklistStat(task).total}` : `${task.progress}%`"
          :danger="isOverdue(task.dueDate, task.status, today)"
          :class="{ 'is-overdue': isOverdue(task.dueDate, task.status, today) }"
          clickable
          @click="openTask(task)"
        >
          <template #badges>
            <span class="ui-task-badge ui-task-badge--once">{{ taskTypeBadge(task.type) }}</span>
            <span class="ui-task-badge">{{ task.priority }}</span>
            <span v-if="isOverdue(task.dueDate, task.status, today)" class="ui-task-badge ui-task-badge--danger">{{ t('badge.overdue') }}</span>
            <span v-if="isHighPriority(task.priority)" class="ui-task-badge ui-task-badge--danger">{{ t('badge.highPriority') }}</span>
          </template>
          <template #meta>
            <v-icon icon="mdi-calendar-outline" size="13" />
            <span v-if="task.dueDate">{{ t('task.dueDateLabel', { date: task.dueDate }) }}</span>
            <span v-else>{{ t('task.noDue') }}</span>
          </template>
          <template #chips>
            <span v-if="task.krCode" class="ui-task-chip ui-task-chip--project">{{ task.krCode }}</span>
          </template>
          <Checklist :items="task.checklist" @toggle="store.toggleChecklistItem(task.id, $event.index, $event.done)" />
          <div class="d-flex ga-2 mt-3" @click.stop>
            <v-btn size="x-small" color="primary" variant="tonal" @click="markDone(task)">{{ t('focus.markDone') }}</v-btn>
          </div>
        </UiTaskCard>
      </v-col>
    </v-row>

    <!-- 循环任务组 -->
    <div class="section-title mt-6">
      <v-icon icon="mdi-refresh" />
      {{ t('focus.recurringGroup') }}
      <v-spacer />
      <span class="text-caption text-medium-emphasis">{{ t('focus.recurringTasksHint') }}</span>
    </div>
    <v-alert v-if="!recurringTasks.length" type="info" variant="tonal">{{ t('focus.emptyGroup') }}</v-alert>
    <v-row v-else dense>
      <v-col v-for="task in recurringTasks" :key="task.id" cols="12" md="6">
        <UiTaskCard
          :area-id="task.areaId"
          :title="task.title"
          :progress="0"
          :progress-label="''"
          :show-progress="false"
          clickable
          @click="openTask(task)"
        >
          <template #badges>
            <span class="ui-task-badge ui-task-badge--recurring">{{ taskTypeBadge(task.type) }}</span>
            <span class="ui-task-badge">{{ task.priority }}</span>
            <span v-if="isHighPriority(task.priority)" class="ui-task-badge ui-task-badge--danger">{{ t('badge.highPriority') }}</span>
          </template>
          <template #meta>
            <v-icon icon="mdi-refresh" size="13" />
            {{ task.cycleRule ? ruleLabel(task.cycleRule) : '' }}
          </template>
          <template #chips>
            <span v-if="task.krCode" class="ui-task-chip ui-task-chip--project">{{ task.krCode }}</span>
          </template>
          <div class="d-flex ga-2 mt-3" @click.stop>
            <v-btn size="x-small" color="primary" variant="tonal" @click="markDone(task)">{{ t('focus.complete') }}</v-btn>
          </div>
        </UiTaskCard>
      </v-col>
    </v-row>

    <!-- 月末复盘提醒组 -->
    <div class="section-title mt-6">
      <v-icon icon="mdi-note-text-outline" />
      {{ t('focus.reviewReminder') }}
      <v-spacer />
      <span class="text-caption text-medium-emphasis">{{ monthEnd ? t('focus.reviewPeriod', { year: store.activeYear, month: currentMonth }) : t('focus.onlyMonthEnd') }}</span>
    </div>
    <v-alert v-if="!monthEnd" type="info" variant="tonal">{{ t('focus.reviewHint') }}</v-alert>
    <template v-else>
      <v-alert v-if="!reviewKrs.length && !nextGoalKrs.length" type="success" variant="tonal">{{ t('focus.reviewCleared') }}</v-alert>

      <v-row v-if="reviewKrs.length" dense>
        <v-col v-for="kr in reviewKrs" :key="kr.id" cols="12" md="6">
          <UiTaskCard :area-id="store.findGoal(kr.goalId)?.areaId || ''" :title="kr.name" :progress="kr.progress" :progress-label="`${kr.progress}%`" clickable @click="openKr(kr)">
            <template #badges>
              <span class="ui-task-badge" :class="kr.status === '进行中' ? 'ui-task-badge--recurring' : 'ui-task-badge--once'">{{ status(kr.status) }}</span>
              <span class="ui-task-badge ui-task-badge--danger">{{ t('keyResult.reviewPending') }}</span>
            </template>
            <template #meta>
              <v-icon icon="mdi-target" size="13" /> {{ kr.code }}
            </template>
            <div class="d-flex flex-wrap ga-2 mt-3" @click.stop>
              <v-btn size="x-small" color="primary" variant="tonal" @click="openReview(kr)">{{ t('focus.fillReview') }}</v-btn>
              <v-btn size="x-small" variant="text" @click="viewKrTasks(kr)">{{ t('okr.viewTasks') }}</v-btn>
            </div>
          </UiTaskCard>
        </v-col>
      </v-row>

      <div v-if="nextGoalKrs.length" class="section-title mt-5">
        <v-icon icon="mdi-flag-plus-outline" />
        {{ t('focus.nextGoalReminder') }}
        <v-spacer />
        <span class="text-caption text-medium-emphasis">{{ t('focus.nextGoalHint') }}</span>
      </div>
      <v-row v-if="nextGoalKrs.length" dense>
        <v-col v-for="kr in nextGoalKrs" :key="kr.id" cols="12" md="6">
          <UiTaskCard :area-id="store.findGoal(kr.goalId)?.areaId || ''" :title="kr.name" :progress="kr.progress" :progress-label="`${kr.progress}%`" clickable @click="openKr(kr)">
            <template #badges>
              <span class="ui-task-badge ui-task-badge--recurring">{{ t('focus.missingNextGoal') }}</span>
            </template>
            <template #meta>
              <v-icon icon="mdi-target" size="13" /> {{ kr.code }}
            </template>
            <div class="d-flex ga-2 mt-3" @click.stop>
              <v-btn size="x-small" color="warning" variant="tonal" @click="openReview(kr, currentMonth + 1)">{{ t('focus.setNextGoal') }}</v-btn>
            </div>
          </UiTaskCard>
        </v-col>
      </v-row>
    </template>

    <TaskEditorDialog v-model="taskDialog" :task="editingTask" :key-results="yearKeyResults" :projects="store.projects" @saved="notify(t('toast.saved'))" />
    <KrEditorDialog v-model="krDialog" :year="store.activeYear" :key-result="editingKr" @saved="notify(t('toast.saved'))" />
    <ReviewDialog v-model="reviewDialog" :year="store.activeYear" :key-result="reviewKr" :initial-month="reviewMonth" @saved="notify(t('toast.reviewSaved'))" />
    <ToastSnackbar v-model="toast" :message="toastMessage" />
  </div>
</template>
