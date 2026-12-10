<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { KR_STATUSES, type Kr, type KrStatus } from '@/types'
import { useOkrStore } from '@/stores/okr'
import { useLabels } from '@/i18n/labels'

const props = defineProps<{
  modelValue: boolean
  year: number
  kr: Kr | null
  goals: { goalId: string; goalName: string }[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
}>()

const store = useOkrStore()
const { t, areaItems, krStatusItems } = useLabels()
const NEW_GOAL = '__new__'
const saving = ref(false)

const form = reactive({
  name: '',
  area: '',
  goalId: '',
  newGoalId: '',
  newGoalName: '',
  krNo: '',
  status: KR_STATUSES[0] as KrStatus,
  progress: 0,
  monthlyReview: false
})

const goalOptions = ref<{ value: string; label: string }[]>([])

watch(
  () => [props.modelValue, props.kr, props.goals, props.year] as const,
  () => {
    if (!props.modelValue) return
    goalOptions.value = [
      ...props.goals.map((goal) => ({ value: goal.goalId, label: `${goal.goalId} · ${goal.goalName}` })),
      { value: NEW_GOAL, label: t('kr.newGoal') }
    ]
    form.name = props.kr?.name || ''
    form.area = props.kr?.area || store.areas[0]?.name || ''
    form.goalId = props.kr?.goalId || ''
    form.newGoalId = ''
    form.newGoalName = ''
    form.krNo = props.kr?.krNo || ''
    form.status = props.kr?.status || KR_STATUSES[0]
    form.progress = Number(props.kr?.progress || 0)
    form.monthlyReview = Boolean(props.kr?.monthlyReview)
  },
  { immediate: true }
)

function close(): void {
  emit('update:modelValue', false)
}

function save(): void {
  if (!form.name.trim()) return
  const isNewGoal = form.goalId === NEW_GOAL
  if (isNewGoal && !form.newGoalId.trim()) return

  saving.value = true
  try {
    const values: Partial<Kr> = {
      year: props.year,
      name: form.name.trim(),
      area: form.area,
      goalId: isNewGoal ? form.newGoalId.trim() : form.goalId,
      goalName: isNewGoal ? form.newGoalName.trim() : props.goals.find((goal) => goal.goalId === form.goalId)?.goalName || '',
      krNo: form.krNo.trim(),
      status: form.status as Kr['status'],
      progress: form.progress,
      monthlyReview: form.monthlyReview
    }
    if (props.kr) store.updateKr(props.kr.id, values)
    else store.addKr(values)
    emit('saved')
    close()
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <v-dialog :model-value="modelValue" max-width="620" scrollable @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="lg">
      <v-card-title>{{ kr ? t('kr.editTitle') : t('kr.addTitle') }}</v-card-title>
      <v-card-text>
        <v-row dense>
          <v-col cols="12" md="8">
            <v-text-field v-model="form.name" :label="t('kr.name')" required hide-details />
          </v-col>
          <v-col cols="12" md="4">
            <v-select v-model="form.area" :items="areaItems" :label="t('common.area')" hide-details />
          </v-col>
          <v-col cols="12" md="6">
            <v-select v-model="form.goalId" :items="goalOptions" item-title="label" item-value="value" :label="t('kr.goal')" hide-details />
          </v-col>
          <v-col cols="12" md="3">
            <v-text-field v-model="form.krNo" :label="t('kr.krNo')" hide-details />
          </v-col>
          <v-col cols="12" md="3">
            <v-select v-model="form.status" :items="krStatusItems" :label="t('common.status')" hide-details />
          </v-col>
          <template v-if="form.goalId === NEW_GOAL">
            <v-col cols="12" md="6">
              <v-text-field v-model="form.newGoalId" :label="t('kr.newGoalId')" hide-details />
            </v-col>
            <v-col cols="12" md="6">
              <v-text-field v-model="form.newGoalName" :label="t('kr.newGoalName')" hide-details />
            </v-col>
          </template>
          <v-col cols="12">
            <div class="d-flex align-center ga-4">
              <span class="text-body-2 text-medium-emphasis">{{ t('common.progress') }}</span>
              <v-slider v-model="form.progress" :min="0" :max="100" step="1" hide-details class="flex-grow-1" />
              <span class="text-body-2 font-weight-bold" style="width: 42px; text-align: right">{{ form.progress }}%</span>
            </div>
          </v-col>
          <v-col cols="12">
            <v-checkbox v-model="form.monthlyReview" :label="t('kr.monthlyReview')" density="compact" hide-details />
          </v-col>
        </v-row>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn variant="text" @click="close">{{ t('common.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :loading="saving" @click="save">{{ t('common.save') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
