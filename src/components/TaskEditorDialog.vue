<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
  type ChecklistItem,
  type CycleRule,
  type KeyResult,
  type Priority,
  type Project,
  type TaskStatus,
  type TaskType,
  type TaskWithContext
} from '@/types'
import { useOkrStore } from '@/stores/okr'
import { defaultCycleRule, isValidCycleRule } from '@/utils/cycle'
import { todayISO } from '@/utils/date'
import { useLabels } from '@/i18n/labels'
import ConfirmDialog from '@/components/ConfirmDialog.vue'

const props = defineProps<{
  modelValue: boolean
  task: TaskWithContext | null
  keyResults: KeyResult[]
  projects: Project[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
  deleted: []
}>()

const store = useOkrStore()
const { t, status, ruleLabel, taskStatusItems, taskTypeItems, freqItems, weekdayItems, monthDayItems, isRecurring } = useLabels()
const saving = ref(false)
const deleteOpen = ref(false)
const errors = reactive({ title: '', weekdays: '', days: '', interval: '' })

const form = reactive({
  title: '',
  projectId: '',
  krId: '',
  status: '未开始' as TaskStatus,
  priority: '🌟🌟🌟' as Priority,
  progress: 0,
  dueDate: '',
  startDate: '',
  note: '',
  type: '专项任务' as TaskType
})
const cycle = reactive<CycleRule>(defaultCycleRule())
const checklist = ref<ChecklistItem[]>([])

const krItems = computed(() => [
  { value: '', title: t('task.noKeyResult') },
  ...props.keyResults.map((kr) => ({ value: kr.id, title: `${kr.code} · ${kr.name}` }))
])
const projectItems = computed(() => [
  { value: '', title: t('task.noProject') },
  ...props.projects.map((project) => ({ value: project.id, title: `${project.code} · ${project.name}` }))
])

// 仅无清单的专项任务开放手动进度；含清单时进度由勾选比例推导，循环任务不设进度
const showProgressSlider = computed(() =>
  form.type === '专项任务' && !checklist.value.some((item) => item.text.trim())
)

watch(
  () => [props.modelValue, props.task] as const,
  () => {
    if (!props.modelValue) return
    errors.title = errors.weekdays = errors.days = errors.interval = ''
    const task = props.task
    form.title = task?.title || ''
    form.projectId = task?.projectId || ''
    form.krId = task?.krId || ''
    form.status = task?.status || TASK_STATUSES[0]
    const priority = task?.priority as Priority
    form.priority = PRIORITIES.includes(priority) ? priority : '🌟🌟🌟'
    form.progress = task?.progress || 0
    form.dueDate = task?.dueDate || ''
    form.startDate = task?.startDate || ''
    form.note = task?.note || ''
    form.type = task?.type || TASK_TYPES[0]
    // 循环任务起算日默认取创建日（cycle-rules 规格）；兼容旧数据里存在 dueDate 的循环任务
    if (form.type === '循环任务') {
      if (!form.startDate) form.startDate = form.dueDate || todayISO()
      form.dueDate = ''
    }
    const rule = task?.cycleRule && isValidCycleRule(task.cycleRule) ? task.cycleRule : defaultCycleRule()
    Object.assign(cycle, rule)
    checklist.value = (task?.checklist || []).map((item) => ({ ...item }))
  },
  { immediate: true }
)

// 从专项任务切换为循环任务时补上起算日
watch(() => form.type, (type) => {
  if (type === '循环任务' && !form.startDate) form.startDate = todayISO()
})

function addChecklistItem(): void {
  checklist.value.push({ text: '', done: false })
}

function removeChecklistItem(index: number): void {
  checklist.value.splice(index, 1)
}

function validate(): boolean {
  errors.title = form.title.trim() ? '' : '请填写任务名称'
  errors.weekdays = errors.days = errors.interval = ''
  if (form.type === '循环任务') {
    if (cycle.freq === 'weekdays' && !cycle.weekdays.length) errors.weekdays = '请至少选择一项'
    if (cycle.freq === 'monthly' && !cycle.days.length) errors.days = '请至少选择一项'
    const interval = Number(cycle.interval)
    if (cycle.freq === 'every_n_days' && (!Number.isInteger(interval) || interval < 1 || interval > 1000)) {
      errors.interval = '间隔天数需为 1–1000'
    }
  }
  return !errors.title && !errors.weekdays && !errors.days && !errors.interval
}

function close(): void {
  emit('update:modelValue', false)
}

function save(): void {
  if (!validate()) return
  saving.value = true
  try {
    const values = {
      title: form.title.trim(),
      projectId: form.projectId,
      krId: form.krId,
      status: form.status,
      priority: form.priority,
      dueDate: form.type === '循环任务' ? '' : form.dueDate,
      startDate: form.type === '循环任务' ? form.startDate : '',
      note: form.note,
      type: form.type,
      progress: form.type === '专项任务' ? form.progress : 0,
      cycleRule: form.type === '循环任务' ? { ...cycle, interval: Number(cycle.interval) } : null,
      checklist: form.type === '专项任务' ? checklist.value.filter((item) => item.text.trim()) : []
    }
    if (props.task) store.updateTask(props.task.id, values)
    else store.addTask(values)
    emit('saved')
    close()
  } finally {
    saving.value = false
  }
}

function confirmDelete(): void {
  if (!props.task) return
  store.deleteTask(props.task.id)
  emit('deleted')
  deleteOpen.value = false
  close()
}
</script>

<template>
  <v-dialog :model-value="modelValue" max-width="720" scrollable @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="lg">
      <v-card-title>{{ task ? t('task.editTitle') : t('task.addTitle') }}</v-card-title>
      <v-card-text>
        <v-row dense>
          <v-col cols="12" md="8">
            <v-text-field v-model="form.title" :label="t('task.name')" :error-messages="errors.title" hide-details="auto" autofocus />
          </v-col>
          <v-col cols="12" md="4">
            <v-select v-model="form.type" :items="taskTypeItems" item-title="title" item-value="value" :label="t('task.type')" hide-details />
          </v-col>
          <v-col cols="12" md="6">
            <v-select v-model="form.projectId" :items="projectItems" item-title="title" item-value="value" :label="t('task.project')" hide-details />
          </v-col>
          <v-col cols="12" md="6">
            <v-select v-model="form.krId" :items="krItems" item-title="title" item-value="value" :label="t('task.relatedKeyResult')" hide-details />
          </v-col>
          <v-col cols="12" md="4">
            <v-select v-model="form.status" :items="taskStatusItems" item-title="title" item-value="value" :label="t('common.status')" hide-details />
          </v-col>
          <v-col cols="12" md="4">
            <v-select v-model="form.priority" :items="PRIORITIES" :label="t('task.priority')" hide-details />
          </v-col>
          <v-col cols="12" md="4">
            <v-text-field v-if="form.type === '循环任务'" v-model="form.startDate" :label="t('cycle.startDate')" type="date" hide-details />
            <v-text-field v-else v-model="form.dueDate" :label="t('task.dueDate')" type="date" hide-details />
          </v-col>
          <v-col cols="12">
            <v-text-field v-model="form.note" :label="t('task.note')" hide-details />
          </v-col>

          <template v-if="isRecurring(form.type)">
            <v-col cols="12" md="4">
              <v-select v-model="cycle.freq" :items="freqItems" item-title="title" item-value="value" :label="t('cycle.freq')" hide-details />
            </v-col>
            <v-col v-if="cycle.freq === 'weekdays'" cols="12" md="8">
              <v-select
                v-model="cycle.weekdays"
                :items="weekdayItems"
                item-title="title"
                item-value="value"
                multiple
                :label="t('cycle.selectWeekdays')"
                :error-messages="errors.weekdays"
                hide-details="auto"
              />
            </v-col>
            <v-col v-if="cycle.freq === 'monthly'" cols="12" md="8">
              <v-select
                v-model="cycle.days"
                :items="monthDayItems"
                item-title="title"
                item-value="value"
                multiple
                :label="t('cycle.selectDays')"
                :error-messages="errors.days"
                hide-details="auto"
              />
            </v-col>
            <v-col v-if="cycle.freq === 'every_n_days'" cols="12" md="4">
              <v-text-field v-model.number="cycle.interval" :label="t('cycle.interval')" type="number" :error-messages="errors.interval" hide-details="auto" />
            </v-col>
            <v-col cols="12" md="4">
              <v-text-field v-model="cycle.time" :label="t('cycle.time')" placeholder="09:00" hide-details />
            </v-col>
            <v-col cols="12">
              <div class="text-caption text-medium-emphasis">{{ t('cycle.preview') }}：{{ ruleLabel(cycle) }}</div>
            </v-col>
          </template>

          <template v-else>
            <v-col v-if="showProgressSlider" cols="12">
              <div class="d-flex align-center ga-4">
                <span class="text-body-2 text-medium-emphasis">{{ t('common.progress') }}</span>
                <v-slider v-model="form.progress" :min="0" :max="100" step="1" hide-details class="flex-grow-1" />
                <span class="text-body-2 font-weight-bold" style="width: 42px; text-align: right">{{ form.progress }}%</span>
              </div>
            </v-col>
            <v-col cols="12">
              <div class="d-flex align-center mb-1">
                <span class="text-body-2 font-weight-medium">{{ t('task.checklist') }}</span>
                <v-spacer />
                <v-btn size="x-small" variant="tonal" prepend-icon="mdi-plus" @click="addChecklistItem">{{ t('task.addChecklist') }}</v-btn>
              </div>
              <div v-for="(item, index) in checklist" :key="index" class="d-flex align-center ga-2 mb-1">
                <v-checkbox v-model="item.done" density="compact" hide-details />
                <v-text-field v-model="item.text" density="compact" :label="t('task.checklistText')" hide-details class="flex-grow-1" />
                <v-btn size="small" variant="text" icon="mdi-delete-outline" @click="removeChecklistItem(index)" />
              </div>
            </v-col>
          </template>
        </v-row>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn v-if="task" color="error" variant="text" class="mr-auto" @click="deleteOpen = true">{{ t('common.delete') }}</v-btn>
        <v-btn variant="text" @click="close">{{ t('common.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :loading="saving" @click="save">{{ t('common.save') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <ConfirmDialog
    v-model="deleteOpen"
    :title="t('task.deleteTitle')"
    :message="t('task.deleteMessage', { name: task?.title || '' })"
    :confirm-text="t('common.delete')"
    danger
    @confirm="confirmDelete"
  />
</template>
