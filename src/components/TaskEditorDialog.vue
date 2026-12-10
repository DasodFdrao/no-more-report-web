<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import {
  PRIORITIES,
  TASK_STATUSES,
  TASK_TYPES,
  type ChecklistItem,
  type CycleRule,
  type Kr,
  type Task,
  type TaskStatus,
  type TaskType,
  type TaskWithContext
} from '@/types'
import { useOkrStore } from '@/stores/okr'
import { buildCycleRule, defaultCycleRule, parseCycleRule } from '@/utils/cycle'
import { useLabels } from '@/i18n/labels'

const props = defineProps<{
  modelValue: boolean
  year: number
  task: TaskWithContext | null
  krs: Kr[]
  projects: string[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
}>()

const store = useOkrStore()
const { t, taskStatusItems, taskTypeItems, freqItems, weekdayItems, weekday, isRecurring } = useLabels()
const saving = ref(false)
const weekdays = [1, 2, 3, 4, 5, 6, 7]

const form = reactive({
  title: '',
  project: '',
  projectCode: '',
  krId: '',
  status: TASK_STATUSES[0] as TaskStatus,
  priority: '🌟🌟🌟' as (typeof PRIORITIES)[number],
  dueDate: '',
  note: '',
  type: TASK_TYPES[0] as TaskType
})
const cycle = reactive<CycleRule>(defaultCycleRule())
const checklist = ref<ChecklistItem[]>([])

const krOptions = computed(() => [
  { value: '', label: t('task.noKr') },
  ...props.krs.map((kr) => ({ value: kr.id, label: `${kr.goalId} ${kr.krNo} · ${kr.name}` }))
])

watch(
  () => [props.modelValue, props.task, props.krs, props.projects] as const,
  () => {
    if (!props.modelValue) return
    const task = props.task
    form.title = task?.title || ''
    form.project = task?.project || ''
    form.projectCode = task?.projectCode || ''
    form.krId = task?.krId || ''
    form.status = task?.status || TASK_STATUSES[0]
    form.priority = (task?.priority as (typeof PRIORITIES)[number]) || '🌟🌟🌟'
    form.dueDate = task?.dueDate || ''
    form.note = task?.note || ''
    form.type = task?.type || TASK_TYPES[0]
    Object.assign(cycle, parseCycleRule(task?.cycleRule))
    checklist.value = (task?.checklist || []).map((item) => ({ ...item }))
  },
  { immediate: true }
)

function close(): void {
  emit('update:modelValue', false)
}

function addChecklistItem(): void {
  checklist.value.push({ text: '', done: false })
}

function removeChecklistItem(index: number): void {
  checklist.value.splice(index, 1)
}

function save(): void {
  if (!form.title.trim()) return
  saving.value = true
  try {
    const values: Partial<Task> = {
      title: form.title.trim(),
      project: String(form.project || '').trim(),
      projectCode: form.projectCode,
      krId: form.krId,
      status: form.status as Task['status'],
      priority: form.priority,
      dueDate: form.dueDate,
      note: form.note,
      type: form.type as Task['type'],
      cycleRule: form.type === '循环任务' ? buildCycleRule(cycle) : '',
      checklist: form.type === '专项任务'
        ? checklist.value.filter((item) => item.text.trim())
        : []
    }
    if (props.task) store.updateTask(props.task.id, values)
    else store.addTask(values)
    emit('saved')
    close()
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <v-dialog :model-value="modelValue" max-width="720" scrollable @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="lg">
      <v-card-title>{{ task ? t('task.editTitle') : t('task.addTitle') }}</v-card-title>
      <v-card-text>
        <v-row dense>
          <v-col cols="12" md="8">
            <v-text-field v-model="form.title" :label="t('task.name')" hide-details />
          </v-col>
          <v-col cols="12" md="4">
            <v-select v-model="form.krId" :items="krOptions" item-title="label" item-value="value" :label="t('task.relatedKr')" hide-details />
          </v-col>
          <v-col cols="12" md="8">
            <v-combobox v-model="form.project" :items="projects" :label="t('task.project')" hide-details />
          </v-col>
          <v-col cols="12" md="4">
            <v-text-field
              v-model="form.projectCode"
              :label="t('task.projectCode')"
              maxlength="3"
              :placeholder="t('task.projectCodePlaceholder')"
              :hint="t('task.projectCodeHint')"
              persistent-hint
            />
          </v-col>
          <v-col cols="12" md="4">
            <v-select v-model="form.status" :items="taskStatusItems" :label="t('common.status')" hide-details />
          </v-col>
          <v-col cols="12" md="4">
            <v-select v-model="form.priority" :items="PRIORITIES" :label="t('task.priority')" hide-details />
          </v-col>
          <v-col cols="12" md="4">
            <v-text-field v-model="form.dueDate" :label="t('task.dueDate')" type="date" hide-details />
          </v-col>
          <v-col cols="12" md="6">
            <v-select v-model="form.type" :items="taskTypeItems" :label="t('task.type')" hide-details />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field v-model="form.note" :label="t('task.note')" hide-details />
          </v-col>

          <template v-if="isRecurring(form.type)">
            <v-col cols="12" md="4">
              <v-select
                v-model="cycle.freq"
                :items="freqItems"
                item-title="title"
                item-value="value"
                :label="t('cycle.freq')"
                hide-details
              />
            </v-col>
            <v-col v-if="cycle.freq === 'weekdays'" cols="12" md="8">
              <v-select v-model="cycle.weekdays" :items="weekdayItems" item-title="title" item-value="value" multiple :label="t('cycle.selectWeekdays')" hide-details>
                <template #selection="{ item }">{{ t('cycle.weekdayOption', { day: weekday(item.value) }) }}</template>
              </v-select>
            </v-col>
            <v-col v-if="cycle.freq === 'monthly'" cols="12" md="4">
              <v-text-field v-model.number="cycle.day" :label="t('cycle.day')" type="number" min="1" max="31" hide-details />
            </v-col>
            <v-col v-if="cycle.freq === 'every_n_days'" cols="12" md="4">
              <v-text-field v-model.number="cycle.interval" :label="t('cycle.interval')" type="number" min="1" hide-details />
            </v-col>
            <v-col cols="12" md="4">
              <v-text-field v-model="cycle.time" :label="t('cycle.time')" placeholder="09:00" hide-details />
            </v-col>
          </template>

          <template v-else>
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
        <v-btn variant="text" @click="close">{{ t('common.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :loading="saving" @click="save">{{ t('common.save') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
