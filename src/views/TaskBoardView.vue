<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useOkrStore } from '@/stores/okr'
import type { TaskWithContext } from '@/types'
import { isOverdue } from '@/utils/date'
import { checklistStat, isHighPriority } from '@/utils/area'
import { useLabels } from '@/i18n/labels'
import TaskEditorDialog from '@/components/TaskEditorDialog.vue'
import UiTaskCard from '@/components/UiTaskCard.vue'
import Checklist from '@/components/Checklist.vue'
import HeroCard from '@/components/HeroCard.vue'
import ToastSnackbar from '@/components/ToastSnackbar.vue'
import { useToast } from '@/composables/useToast'

const store = useOkrStore()
const route = useRoute()
const { t, status, taskTypeBadge, ruleLabel, areaItems, isRecurring } = useLabels()
const { toast, toastMessage, notify } = useToast()

const board = computed(() => store.getBoard(store.activeYear))
const areaFilter = ref('')
const projectFilter = ref('')
const krFilter = ref('')
const editor = ref(false)
const editingTask = ref<TaskWithContext | null>(null)

onMounted(() => {
  // 从 OKR一览跳转时按 query 预置年份与关键结果筛选（okr-board 规格）
  const year = Number(route.query.year)
  if (Number.isInteger(year) && store.years.includes(year)) store.setActiveYear(year)
  krFilter.value = String(route.query.krId || '')
})
watch(
  () => route.query.krId,
  (value) => { krFilter.value = String(value || '') }
)

const keyResultItems = computed(() => [
  { value: '', title: t('filter.allKeyResult') },
  ...board.value.keyResults.map((kr) => ({ value: kr.id, title: `${kr.code} · ${kr.name}` }))
])
const projectItems = computed(() => [
  { value: '', title: t('filter.allProject') },
  ...board.value.projects.map((project) => ({ value: project.id, title: `${project.code} · ${project.name}` }))
])

const filteredTasks = computed(() => board.value.tasks.filter((task) => {
  const areaMatch = !areaFilter.value || task.areaId === areaFilter.value
  const projectMatch = !projectFilter.value || task.projectId === projectFilter.value
  const krMatch = !krFilter.value || task.krId === krFilter.value
  return areaMatch && projectMatch && krMatch
}))

const columns = [
  { status: '未开始', icon: 'mdi-play-circle-outline', color: 'grey-darken-1', label: 'status.notStarted' },
  { status: '进行中', icon: 'mdi-progress-clock', color: 'primary', label: 'status.inProgress' },
  { status: '已完成', icon: 'mdi-check-circle-outline', color: 'success', label: 'status.done' },
  { status: '已取消', icon: 'mdi-close-circle-outline', color: 'error', label: 'status.cancelled' }
] as const

function tasksOf(value: string): TaskWithContext[] {
  return filteredTasks.value.filter((task) => task.status === value)
}

// 统计条基于筛选后的结果计算（task-board 规格）
const stats = computed(() => {
  const list = filteredTasks.value
  return {
    total: list.length,
    todo: list.filter((task) => task.status === '未开始').length,
    doing: list.filter((task) => task.status === '进行中').length,
    done: list.filter((task) => task.status === '已完成').length,
    cancelled: list.filter((task) => task.status === '已取消').length,
    overdue: list.filter((task) => isOverdue(task.dueDate, task.status, board.value.today)).length
  }
})

const heroStats = computed(() => [
  { label: t('stat.total'), value: stats.value.total },
  { label: t('stat.notStarted'), value: stats.value.todo },
  { label: t('stat.active'), value: stats.value.doing },
  { label: t('stat.done'), value: stats.value.done },
  { label: t('stat.cancelled'), value: stats.value.cancelled },
  { label: t('stat.overdue'), value: stats.value.overdue }
])

function openEditor(task: TaskWithContext | null = null): void {
  editingTask.value = task
  editor.value = true
}

function advance(task: TaskWithContext): void {
  store.advanceTask(task.id)
  notify(task.type === '循环任务' && task.status === '进行中' ? t('toast.recurringRefreshed') : t('toast.statusUpdated'))
}

// 状态按钮文案：与 advanceTask 的实际状态流转保持一致
function advanceLabel(task: TaskWithContext): string {
  if (task.status === '进行中') return isRecurring(task.type) ? t('focus.complete') : t('focus.markDone')
  if (task.status === '已完成' || task.status === '已取消') return t('focus.restart')
  return t('status.inProgress')
}
</script>

<template>
  <div class="page-shell">
    <HeroCard :title="t('nav.task')" :subtitle="t('taskBoard.subtitle')" :stats="heroStats" />

    <div class="d-flex flex-wrap align-center ga-3 mt-5 mb-4">
      <v-select v-model="areaFilter" :items="[{ value: '', title: t('filter.allArea') }, ...areaItems]" item-title="title" item-value="value" :label="t('filter.area')" density="compact" hide-details variant="underlined" style="max-width: 180px" />
      <v-select v-model="projectFilter" :items="projectItems" item-title="title" item-value="value" :label="t('filter.project')" density="compact" hide-details variant="underlined" style="max-width: 200px" />
      <v-select v-model="krFilter" :items="keyResultItems" item-title="title" item-value="value" :label="t('filter.keyResult')" density="compact" hide-details variant="underlined" style="max-width: 260px" />
      <v-spacer />
      <v-btn color="primary" variant="flat" prepend-icon="mdi-plus" @click="openEditor()">{{ t('task.addTitle') }}</v-btn>
    </div>

    <div class="board-scroll">
      <div v-for="column in columns" :key="column.status" class="board-column-wrap">
        <v-card variant="outlined" rounded="lg" class="pa-3 board-column soft-border">
          <div class="d-flex align-center mb-3">
            <v-icon :icon="column.icon" :color="column.color" size="18" class="mr-2" />
            <span class="font-weight-bold">{{ t(column.label) }}</span>
            <v-spacer />
            <span class="text-caption text-medium-emphasis">{{ t('common.items', { n: tasksOf(column.status).length }) }}</span>
          </div>

          <UiTaskCard
            v-for="task in tasksOf(column.status)"
            :key="task.id"
            class="mb-3"
            :class="{ 'is-overdue': isOverdue(task.dueDate, task.status, board.today) }"
            :area-id="task.areaId"
            :title="task.title"
            :progress="task.displayProgress"
            :progress-label="checklistStat(task).total ? `${checklistStat(task).done}/${checklistStat(task).total}` : `${task.progress}%`"
            :show-progress="!isRecurring(task.type)"
            :danger="isOverdue(task.dueDate, task.status, board.today)"
            clickable
            @click="openEditor(task)"
          >
            <template #badges>
              <span class="ui-task-badge" :class="isRecurring(task.type) ? 'ui-task-badge--recurring' : 'ui-task-badge--once'">{{ taskTypeBadge(task.type) }}</span>
              <span class="ui-task-badge ui-task-badge--once">{{ task.code }}</span>
              <span class="ui-task-badge">{{ task.priority }}</span>
              <span v-if="isOverdue(task.dueDate, task.status, board.today)" class="ui-task-badge ui-task-badge--danger">{{ t('badge.overdue') }}</span>
              <span v-if="isHighPriority(task.priority)" class="ui-task-badge ui-task-badge--danger">{{ t('badge.highPriority') }}</span>
            </template>
            <template #meta>
              <v-icon :icon="isRecurring(task.type) ? 'mdi-refresh' : 'mdi-calendar-outline'" size="13" />
              <span v-if="isRecurring(task.type) && task.cycleRule">{{ ruleLabel(task.cycleRule) }}</span>
              <span v-else-if="task.dueDate">{{ t('task.dueDateLabel', { date: task.dueDate }) }}</span>
              <span v-else>{{ t('task.noDue') }}</span>
            </template>
            <template #chips>
              <span class="ui-task-chip">{{ task.area }}</span>
              <span v-if="task.projectCode" class="ui-task-chip ui-task-chip--project">{{ task.projectCode }}</span>
              <span v-if="task.krCode" class="ui-task-chip ui-task-chip--project">{{ task.krCode }}</span>
            </template>

            <div v-if="task.note" class="text-caption text-medium-emphasis mt-2">{{ task.note }}</div>
            <Checklist :items="task.checklist" @toggle="store.toggleChecklistItem(task.id, $event.index, $event.done)" />

            <div class="d-flex flex-wrap ga-2 mt-3" @click.stop>
              <v-btn size="x-small" variant="tonal" @click="advance(task)">{{ advanceLabel(task) }}</v-btn>
            </div>
          </UiTaskCard>

          <div v-if="!tasksOf(column.status).length" class="text-caption text-medium-emphasis text-center py-6">{{ t('taskBoard.noTasks') }}</div>
        </v-card>
      </div>
    </div>

    <TaskEditorDialog v-model="editor" :task="editingTask" :key-results="board.keyResults" :projects="board.projects" @saved="notify(t('toast.saved'))" />

    <ToastSnackbar v-model="toast" :message="toastMessage" />
  </div>
</template>
