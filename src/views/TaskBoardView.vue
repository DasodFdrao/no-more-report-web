<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useOkrStore } from '@/stores/okr'
import type { CardMenuItem, TaskWithContext } from '@/types'
import TaskEditorDialog from '@/components/TaskEditorDialog.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import UiTaskCard from '@/components/UiTaskCard.vue'
import Checklist from '@/components/Checklist.vue'
import HeroCard from '@/components/HeroCard.vue'
import ToastSnackbar from '@/components/ToastSnackbar.vue'
import { useToast } from '@/composables/useToast'
import { parseCycleRule } from '@/utils/cycle'
import { checklistStat, isHighPriority } from '@/utils/area'
import { useLabels } from '@/i18n/labels'

const store = useOkrStore()
const route = useRoute()
const { t, area, areaIcon, areaStyle, taskTypeBadge, cycleLabel, areaItems, isRecurring, isDone, isCancelled } = useLabels()

const board = computed(() => store.getBoard(store.activeYear))
const areaFilter = ref('')
const projectFilter = ref('')
const krFilter = ref('')
const editor = ref(false)
const editingTask = ref<TaskWithContext | null>(null)

onMounted(() => {
  krFilter.value = String(route.query.krId || '')
})
watch(
  () => route.query.krId,
  (value) => {
    krFilter.value = String(value || '')
  }
)

const filteredTasks = computed(() => board.value.tasks.filter((task) => {
  const areaMatch = !areaFilter.value || task.area === areaFilter.value
  const projectMatch = !projectFilter.value || task.project === projectFilter.value
  const krMatch = !krFilter.value || task.krId === krFilter.value
  return areaMatch && projectMatch && krMatch
}))

const columns = [
  { status: '待开始', label: 'taskStatus.todo', color: 'grey-darken-1', icon: 'mdi-play-circle-outline' },
  { status: '进行中', label: 'taskStatus.inProgress', color: 'primary', icon: 'mdi-progress-clock' },
  { status: '已完成', label: 'taskStatus.done', color: 'success', icon: 'mdi-check-circle-outline' },
  { status: '已取消', label: 'taskStatus.cancelled', color: 'error', icon: 'mdi-close-circle-outline' }
] as const

function tasksOf(status: string): TaskWithContext[] {
  return filteredTasks.value.filter((task) => task.status === status)
}

function isOverdue(task: TaskWithContext): boolean {
  return Boolean(task.dueDate && task.status !== '已完成' && task.status !== '已取消' && task.dueDate < board.value.today)
}

const { toast, toastMessage, notify } = useToast()

const heroStats = computed(() => [
  { label: t('stat.total'), value: board.value.stats.total },
  { label: t('stat.active'), value: board.value.stats.doing },
  { label: t('stat.done'), value: board.value.stats.done },
  { label: t('stat.overdue'), value: board.value.stats.overdue }
])

function openEditor(task: TaskWithContext | null = null): void {
  editingTask.value = task
  editor.value = true
}

function advance(task: TaskWithContext): void {
  store.advanceTask(task.id)
  notify(task.type === '循环任务' && task.status === '进行中' ? t('toast.recurringRefreshed') : t('toast.statusUpdated'))
}

function restore(task: TaskWithContext): void {
  store.restoreTask(task.id)
  notify(t('toast.taskRestored'))
}

function sync(task: TaskWithContext): void {
  if (!task.krId) return
  const progress = store.syncKrProgress(task.krId)
  notify(t('toast.krProgressSynced', { progress }))
}

const confirmState = reactive({
  open: false,
  title: '',
  message: '',
  action: (): void => {}
})

function askDeleteTask(task: TaskWithContext): void {
  confirmState.title = t('taskBoard.confirmTitle')
  confirmState.message = t('taskBoard.confirmMessage', { name: task.title })
  confirmState.action = () => {
    store.deleteTask(task.id)
    notify(t('toast.taskDeleted'))
  }
  confirmState.open = true
}

function runConfirm(): void {
  confirmState.action()
  confirmState.action = () => {}
}

function taskMenuItems(task: TaskWithContext): CardMenuItem[] {
  return [
    { title: t('taskBoard.menu.edit'), icon: 'mdi-pencil-outline', action: () => openEditor(task) },
    { title: t('taskBoard.menu.sync'), icon: 'mdi-sync', action: () => sync(task), visible: Boolean(task.krId) },
    { title: t('taskBoard.menu.restore'), icon: 'mdi-restore', action: () => restore(task), visible: isCancelled(task.status) },
    { title: t('taskBoard.menu.delete'), icon: 'mdi-delete-outline', color: 'error', action: () => askDeleteTask(task) }
  ]
}
</script>

<template>
  <div class="page-shell">
    <HeroCard :title="t('nav.tasks')" :subtitle="t('taskBoard.subtitle')" :stats="heroStats" />

    <div class="d-flex flex-wrap align-center ga-3 mt-5 mb-4">
      <v-select
        v-model="areaFilter"
        :items="[{ value: '', title: t('filter.allArea') }, ...areaItems]"
        item-title="title"
        item-value="value"
        :label="t('filter.area')"
        density="compact"
        hide-details
        variant="underlined"
        style="max-width: 180px"
      />
      <v-select
        v-model="projectFilter"
        :items="[
          { value: '', title: t('filter.allProject') },
          ...board.projects.map((project) => ({ value: project, title: project }))
        ]"
        item-title="title"
        item-value="value"
        :label="t('filter.project')"
        density="compact"
        hide-details
        variant="underlined"
        style="max-width: 180px"
      />
      <v-select
        v-model="krFilter"
        :items="[
          { value: '', title: t('filter.allKr') },
          ...board.krs.map((kr) => ({ value: kr.id, title: `${kr.goalId} ${kr.krNo} · ${kr.name}` }))
        ]"
        item-title="title"
        item-value="value"
        :label="t('filter.kr')"
        density="compact"
        hide-details
        variant="underlined"
        style="max-width: 300px"
      />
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
            :class="{
              'is-overdue': isOverdue(task),
              'is-done': isDone(task.status),
              'is-cancelled': isCancelled(task.status)
            }"
            :area="task.area"
            :title="task.title"
            :progress="checklistStat(task).total ? checklistStat(task).percent : task.progress"
            :progress-label="checklistStat(task).total ? `${checklistStat(task).done}/${checklistStat(task).total}` : `${task.progress}%`"
            :danger="isOverdue(task)"
            :menu-items="taskMenuItems(task)"
            clickable
            @click-title="advance(task)"
          >
            <template #badges>
              <span class="ui-task-badge" :class="isRecurring(task.type) ? 'ui-task-badge--recurring' : 'ui-task-badge--once'">
                {{ taskTypeBadge(task.type) }}
              </span>
              <span v-if="isOverdue(task)" class="ui-task-badge ui-task-badge--danger">{{ t('badge.overdue') }}</span>
              <span v-if="isHighPriority(task.priority)" class="ui-task-badge ui-task-badge--danger">{{ t('badge.highPriority') }}</span>
              <span v-if="isDone(task.status)" class="ui-task-badge ui-task-badge--success">{{ t('badge.done') }}</span>
              <span v-if="isCancelled(task.status)" class="ui-task-badge ui-task-badge--once">{{ t('badge.cancelled') }}</span>
            </template>

            <template #meta>
              <v-icon :icon="isRecurring(task.type) ? 'mdi-refresh' : 'mdi-calendar-outline'" size="13" />
              <span v-if="isRecurring(task.type)">{{ cycleLabel(parseCycleRule(task.cycleRule)) }}</span>
              <span v-else-if="task.dueDate">{{ t('task.dueDateLabel', { date: task.dueDate }) }}</span>
              <span v-else>{{ t('task.noDue') }}</span>
              <span v-if="task.doneDate">{{ t('task.doneAt', { date: task.doneDate }) }}</span>
            </template>
            <template #metaExtra>
              <div v-if="isOverdue(task)" class="ui-task-card__meta ui-task-card__meta-overdue">
                <v-icon icon="mdi-alert-circle-outline" size="13" /> {{ t('badge.overdue') }}
              </div>
            </template>

            <template #chips>
              <span class="ui-task-chip">{{ area(task.area) }}</span>
              <span v-if="task.krId" class="ui-task-chip ui-task-chip--project">{{ task.krNo }}</span>
            </template>

            <div v-if="task.note" class="text-caption text-medium-emphasis mt-2">{{ task.note }}</div>
            <Checklist :items="task.checklist" @toggle="store.toggleChecklistItem(task.id, $event.index, $event.done)" />
          </UiTaskCard>

          <div v-if="!tasksOf(column.status).length" class="text-caption text-medium-emphasis text-center py-6">{{ t('taskBoard.noTasks') }}</div>
        </v-card>
      </div>
    </div>

    <TaskEditorDialog
      v-model="editor"
      :year="store.activeYear"
      :task="editingTask"
      :krs="board.krs"
      :projects="board.projects"
      @saved="notify(t('toast.taskSaved'))"
    />
    <ConfirmDialog
      v-model="confirmState.open"
      :title="confirmState.title"
      :message="confirmState.message"
      :confirm-text="t('common.delete')"
      danger
      @confirm="runConfirm"
    />
    <ToastSnackbar v-model="toast" :message="toastMessage" />
  </div>
</template>
