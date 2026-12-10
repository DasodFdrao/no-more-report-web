<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { KR_STATUSES, type KeyResult, type KrStatus } from '@/types'
import { useOkrStore } from '@/stores/okr'
import { useLabels } from '@/i18n/labels'
import { validateName } from '@/utils/validation'
import { krYearOptions } from '@/utils/date'
import ConfirmDialog from '@/components/ConfirmDialog.vue'

const props = defineProps<{
  modelValue: boolean
  year: number
  keyResult: KeyResult | null
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
  deleted: []
}>()

const store = useOkrStore()
const { t, status, areaItems, statusItems } = useLabels()
const saving = ref(false)
const deleteOpen = ref(false)

const form = reactive({ name: '', year: props.year, areaId: '', goalId: '', status: '未开始' as KrStatus })
const errors = reactive({ name: '', goalId: '', year: '' })

// 目标仅显示「所选领域 + 所选年份」下的目标（goal-management 规格）
const goalItems = computed(() => store.goalsForYear(Number(form.year), form.areaId).map((goal) => ({
  value: goal.id,
  title: `${goal.code} · ${goal.name}`
})))

// 年份可选范围：[已有年份最小值（无则当前年）, 当前年 + 1]（kr-management 规格）
const yearOptions = computed(() => krYearOptions(store.years))

// 编号由目标派生、只读展示；新建时给出保存后的预期编号
const codePreview = computed(() => {
  if (props.keyResult) return props.keyResult.code
  return store.nextKrCode(form.goalId)
})

watch(
  () => [props.modelValue, props.keyResult, props.year] as const,
  () => {
    if (!props.modelValue) return
    errors.name = errors.goalId = errors.year = ''
    form.name = props.keyResult?.name || ''
    form.year = Number(props.keyResult?.year || props.year)
    form.goalId = props.keyResult?.goalId || ''
    const goal = props.keyResult ? store.findGoal(props.keyResult.goalId) : undefined
    form.areaId = goal?.areaId || store.areas[0]?.id || ''
    form.status = props.keyResult?.status || KR_STATUSES[0]
  },
  { immediate: true }
)

function onAreaChange(): void {
  if (!goalItems.value.some((item) => item.value === form.goalId)) form.goalId = ''
}

// 年份变化后目标可选项随之变化，原选择不在范围内时清空
watch(() => form.year, () => onAreaChange())

function close(): void {
  emit('update:modelValue', false)
}

function save(): void {
  errors.name = validateName(form.name)
  errors.goalId = form.goalId ? '' : '请选择目标'
  errors.year = form.year ? '' : '请选择年份'
  if (errors.name || errors.goalId || errors.year) return

  saving.value = true
  try {
    const values = {
      name: form.name.trim(),
      year: Number(form.year),
      goalId: form.goalId,
      status: form.status
    }
    if (props.keyResult) store.updateKeyResult(props.keyResult.id, values)
    else store.addKeyResult(values)
    emit('saved')
    close()
  } finally {
    saving.value = false
  }
}

function confirmDelete(): void {
  if (!props.keyResult) return
  store.deleteKeyResult(props.keyResult.id)
  emit('deleted')
  deleteOpen.value = false
  close()
}
</script>

<template>
  <v-dialog :model-value="modelValue" max-width="620" scrollable @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="lg">
      <v-card-title>{{ keyResult ? t('keyResult.editTitle') : t('keyResult.addTitle') }}</v-card-title>
      <v-card-text>
        <v-row dense>
          <v-col cols="12" md="8">
            <v-text-field
              v-model="form.name"
              :label="t('keyResult.name')"
              :error-messages="errors.name"
              hide-details="auto"
              autofocus
            />
          </v-col>
          <v-col cols="12" md="4">
            <v-select v-model.number="form.year" :items="yearOptions" :label="t('keyResult.year')" hide-details />
          </v-col>
          <v-col cols="12" md="6">
            <v-select
              v-model="form.areaId"
              :items="areaItems"
              item-title="title"
              item-value="value"
              :label="t('keyResult.area')"
              hide-details
              @update:model-value="onAreaChange"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-select
              v-model="form.goalId"
              :items="goalItems"
              item-title="title"
              item-value="value"
              :label="t('keyResult.goal')"
              :error-messages="errors.goalId"
              hide-details="auto"
            />
          </v-col>
          <v-col cols="12">
            <v-select v-model="form.status" :items="statusItems" item-title="title" item-value="value" :label="t('common.status')" hide-details />
          </v-col>
          <v-col v-if="keyResult" cols="12">
            <div class="text-caption text-medium-emphasis">
              {{ t('keyResult.code') }}：{{ keyResult.code }} · {{ t('common.progress') }} {{ keyResult.progress }}%
            </div>
            <div class="text-caption text-medium-emphasis">{{ t('review.hint') }}</div>
          </v-col>
          <v-col v-else-if="codePreview" cols="12">
            <v-text-field :model-value="codePreview" :label="t('keyResult.code')" readonly hide-details />
          </v-col>
        </v-row>
      </v-card-text>
      <v-card-actions class="justify-end">
        <v-btn v-if="keyResult" color="error" variant="text" class="mr-auto" @click="deleteOpen = true">{{ t('common.delete') }}</v-btn>
        <v-btn variant="text" @click="close">{{ t('common.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :loading="saving" @click="save">{{ t('common.save') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <ConfirmDialog
    v-model="deleteOpen"
    :title="t('keyResult.deleteTitle')"
    :message="t('keyResult.deleteMessage', { name: keyResult?.name || '' })"
    :confirm-text="t('common.delete')"
    danger
    @confirm="confirmDelete"
  />
</template>
