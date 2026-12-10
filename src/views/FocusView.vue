<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useOkrStore } from '@/stores/okr'
import type { CardMenuItem, Kr, TaskWithContext } from '@/types'
import { isLastTwoDaysOfMonth, isOverdue, todayISO } from '@/utils/date'
import { parseCycleRule } from '@/utils/cycle'
import { checklistStat, isHighPriority } from '@/utils/area'
import { useLabels } from '@/i18n/labels'
import ReviewDialog from '@/components/ReviewDialog.vue'
import UiTaskCard from '@/components/UiTaskCard.vue'
import Checklist from '@/components/Checklist.vue'
import HeroCard from '@/components/HeroCard.vue'
import ToastSnackbar from '@/components/ToastSnackbar.vue'
import { useToast } from '@/composables/useToast'

const store = useOkrStore()
const router = useRouter()
const { t, area, taskTypeBadge, krStatus, cycleLabel, isRecurring, isDone, isInProgress } = useLabels()

const now = new Date()
const today = todayISO()
const currentMonth = now.getMonth() + 1
const monthEnd = isLastTwoDaysOfMonth(now)

const focusTasks = computed(() => store.getFocusTasks(today))
const reviewKrs = computed(() => store.getMonthEndReviewKrs(store.activeYear, now))
const nextGoalKrs = computed(() => store.getNextGoalKrs(store.activeYear, now))

const { toast, toastMessage, notify } = useToast()

const heroStats = computed(() => [
  { label: t('stat.todayTasks'), value: focusTasks.value.length },
  { label: `${t('stat.reviewPending')} KR`, value: monthEnd ? reviewKrs.value.length : 0 },
  { label: t('stat.nextGoal'), value: monthEnd ? nextGoalKrs.value.length : 0 }
])

function completeTask(task: TaskWithContext): void {
  store.advanceTask(task.id)
  notify(task.type === '循环任务' ? t('toast.recurringRefreshed') : t('toast.statusUpdated'))
}

function taskMenuItems(task: TaskWithContext): CardMenuItem[] {
  return [
    {
      title: isRecurring(task.type) ? t('focus.menu.complete') : t('focus.menu.markDone'),
      icon: 'mdi-check-circle-outline',
      action: () => completeTask(task)
    },
    {
      title: t('focus.menu.viewBoard'),
      icon: 'mdi-view-list-outline',
      action: () => router.push({ name: 'tasks', query: { krId: task.krId } })
    }
  ]
}

function markReviewed(kr: Kr): void {
  store.updateKr(kr.id, { monthlyReview: true })
  notify(t('toast.markReviewed'))
}

const reviewDialog = ref(false)
const reviewKr = ref<Kr | null>(null)
function openReview(kr: Kr): void {
  reviewKr.value = kr
  reviewDialog.value = true
}
</script>

<template>
  <div class="page-shell">
    <HeroCard :title="t('nav.focus')" :subtitle="t('focus.subtitle', { date: today })" :stats="heroStats" />

    <div class="section-title">
      <v-icon icon="mdi-checkbox-marked-circle-outline" />
      {{ t('focus.todayTasks') }}
      <v-spacer />
      <span class="text-caption text-medium-emphasis">{{ t('focus.todayTasksHint') }}</span>
    </div>

    <v-alert v-if="!focusTasks.length" type="success" variant="tonal">
      {{ t('focus.noTodayTasks') }}
    </v-alert>

    <v-row v-else dense>
      <v-col v-for="task in focusTasks" :key="task.id" cols="12" md="6">
        <UiTaskCard
          :class="{ 'is-overdue': isOverdue(task, today) }"
          :area="task.area"
          :title="task.title"
          :progress="checklistStat(task).total ? checklistStat(task).percent : task.progress"
          :progress-label="checklistStat(task).total ? `${checklistStat(task).done}/${checklistStat(task).total}` : `${task.progress}%`"
          :danger="isOverdue(task, today)"
          :menu-items="taskMenuItems(task)"
          clickable
          @click-title="completeTask(task)"
        >
          <template #badges>
            <span class="ui-task-badge" :class="isRecurring(task.type) ? 'ui-task-badge--recurring' : 'ui-task-badge--once'">
              {{ taskTypeBadge(task.type) }}
            </span>
            <span v-if="isOverdue(task, today)" class="ui-task-badge ui-task-badge--danger">{{ t('badge.overdue') }}</span>
            <span v-else class="ui-task-badge ui-task-badge--success">{{ t('badge.today') }}</span>
            <span v-if="isHighPriority(task.priority)" class="ui-task-badge ui-task-badge--danger">{{ t('badge.highPriority') }}</span>
          </template>

          <template #meta>
            <v-icon icon="mdi-clock-outline" size="13" />
            <span v-if="task.dueDate">{{ t('task.dueDateLabel', { date: task.dueDate }) }}</span>
            <span v-else>{{ t('focus.cycleTrigger', { rule: cycleLabel(parseCycleRule(task.cycleRule)) }) }}</span>
          </template>
          <template #metaExtra>
            <div v-if="isOverdue(task, today)" class="ui-task-card__meta ui-task-card__meta-overdue">
              <v-icon icon="mdi-alert-circle-outline" size="13" /> {{ t('badge.overdue') }}
            </div>
          </template>

          <template #chips>
            <span class="ui-task-chip">{{ area(task.area) }}</span>
            <span v-if="task.krId" class="ui-task-chip ui-task-chip--project">{{ task.krNo }}</span>
          </template>

          <Checklist :items="task.checklist" @toggle="store.toggleChecklistItem(task.id, $event.index, $event.done)" />
        </UiTaskCard>
      </v-col>
    </v-row>

    <div class="section-title mt-6">
      <v-icon icon="mdi-note-text-outline" />
      {{ t('focus.reviewReminder') }}
      <v-spacer />
      <span class="text-caption text-medium-emphasis">{{ monthEnd ? t('focus.reviewPeriod', { year: store.activeYear, month: currentMonth }) : t('focus.onlyMonthEnd') }}</span>
    </div>

    <v-alert v-if="!monthEnd" type="info" variant="tonal">
      {{ t('focus.reviewHint') }}
    </v-alert>

    <template v-else>
      <v-alert v-if="!reviewKrs.length" type="success" variant="tonal">{{ t('focus.reviewCleared') }}</v-alert>
      <v-row v-else dense>
        <v-col v-for="kr in reviewKrs" :key="kr.id" cols="12" md="6">
          <UiTaskCard :area="kr.area" :title="kr.name" :progress="kr.progress" :progress-label="`${kr.progress}%`">
            <template #badges>
              <span
                class="ui-task-badge"
                :class="isDone(kr.status) ? 'ui-task-badge--success' : isInProgress(kr.status) ? 'ui-task-badge--recurring' : 'ui-task-badge--once'"
              >
                {{ krStatus(kr.status) }}
              </span>
              <span class="ui-task-badge ui-task-badge--danger">{{ t('kr.reviewPending') }}</span>
            </template>

            <template #meta>
              <v-icon icon="mdi-target" size="13" />
              {{ kr.goalId }} · {{ kr.krNo }} · {{ kr.goalName }}
            </template>

            <template #chips>
              <span class="ui-task-chip">{{ area(kr.area) }}</span>
              <span class="ui-task-chip ui-task-chip--project">{{ kr.goalId }} {{ kr.krNo }}</span>
            </template>

            <div class="d-flex flex-wrap ga-1 mt-3">
              <v-btn size="x-small" color="primary" variant="tonal" @click="openReview(kr)">{{ t('focus.menu.fillReview') }}</v-btn>
              <v-btn size="x-small" variant="text" @click="markReviewed(kr)">{{ t('focus.menu.markReviewed') }}</v-btn>
            </div>
          </UiTaskCard>
        </v-col>
      </v-row>

      <div class="section-title mt-5">
        <v-icon icon="mdi-flag-plus-outline" />
        {{ t('focus.nextGoalReminder') }}
        <v-spacer />
        <span class="text-caption text-medium-emphasis">{{ t('focus.nextGoalHint') }}</span>
      </div>
      <v-alert v-if="!nextGoalKrs.length" type="success" variant="tonal">{{ t('focus.nextGoalCleared') }}</v-alert>
      <v-row v-else dense>
        <v-col v-for="kr in nextGoalKrs" :key="kr.id" cols="12" md="6">
          <UiTaskCard :area="kr.area" :title="kr.name" :progress="kr.progress" :progress-label="`${kr.progress}%`">
            <template #badges>
              <span
                class="ui-task-badge"
                :class="isDone(kr.status) ? 'ui-task-badge--success' : isInProgress(kr.status) ? 'ui-task-badge--recurring' : 'ui-task-badge--once'"
              >
                {{ krStatus(kr.status) }}
              </span>
              <span class="ui-task-badge ui-task-badge--recurring">{{ t('focus.missingNextGoal') }}</span>
            </template>

            <template #meta>
              <v-icon icon="mdi-target" size="13" />
              {{ kr.goalId }} · {{ kr.krNo }} · {{ kr.goalName }}
            </template>

            <template #chips>
              <span class="ui-task-chip">{{ area(kr.area) }}</span>
              <span class="ui-task-chip ui-task-chip--project">{{ kr.goalId }} {{ kr.krNo }}</span>
            </template>

            <v-btn size="x-small" color="warning" variant="tonal" class="mt-3" @click="openReview(kr)">
              {{ t('focus.setNextGoal') }}
            </v-btn>
          </UiTaskCard>
        </v-col>
      </v-row>
    </template>

    <ReviewDialog
      v-model="reviewDialog"
      :year="store.activeYear"
      :kr="reviewKr"
      :initial-month="currentMonth"
      @saved="notify(t('toast.reviewSaved'))"
    />
    <ToastSnackbar v-model="toast" :message="toastMessage" />
  </div>
</template>
