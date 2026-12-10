<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { KeyResult, Review } from '@/types'
import { useOkrStore } from '@/stores/okr'
import ConfirmDialog from './ConfirmDialog.vue'

const props = defineProps<{
  modelValue: boolean
  year: number
  keyResult: KeyResult | null
  initialMonth?: number
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
}>()

interface FormState {
  goal: string
  result: string
  analysis: string
  progress: number
}

const store = useOkrStore()
const { t } = useI18n()
const month = ref(1)
const reviews = ref<Review[]>([])
const form = reactive<FormState>({ goal: '', result: '', analysis: '', progress: 0 })
const deleteDialog = ref(false)
// 按「年月」暂存未保存内容，避免切换月份时静默丢失，保存时一并落库
const drafts = new Map<string, FormState>()
let draftKrId = ''
let wasOpen = false

const now = new Date()
const monthOptions = computed(() =>
  Array.from({ length: 12 }, (_, i) => ({ month: i + 1, label: t('review.month', { n: i + 1 }) }))
)
const filledCount = computed(() => reviews.value.filter((review) => review.result.trim()).length)
const currentReview = computed(() => reviews.value.find((review) => review.year === props.year && review.month === month.value))
const hasDraft = computed(() => drafts.has(monthKey(props.year, month.value)))

function monthKey(year: number, m: number): string {
  return `${year}-${m}`
}

function reviewOf(value: number): Review | undefined {
  return reviews.value.find((review) => review.year === props.year && review.month === value)
}

function isSelected(value: number): boolean {
  return month.value === value
}

function isFilled(value: number): boolean {
  return Boolean(reviewOf(value)?.result?.trim())
}

function isDraft(value: number): boolean {
  return drafts.has(monthKey(props.year, value))
}

function buttonColor(value: number): string {
  if (isSelected(value)) return 'primary'
  if (isDraft(value)) return 'warning'
  return isFilled(value) ? 'success' : 'default'
}

function buttonVariant(value: number): 'flat' | 'tonal' | 'outlined' {
  if (isSelected(value)) return 'flat'
  return isDraft(value) || isFilled(value) ? 'tonal' : 'outlined'
}

function buttonIcon(value: number): string {
  if (isDraft(value)) return 'mdi-alert-circle'
  if (isFilled(value)) return isSelected(value) ? 'mdi-check' : 'mdi-check-circle'
  return ''
}

function defaultForm(): FormState {
  const saved = currentReview.value
  return {
    goal: saved?.goal || '',
    result: saved?.result || '',
    analysis: saved?.analysis || '',
    progress: props.keyResult
      ? store.defaultReviewProgress(props.keyResult.id, props.year, month.value)
      : saved?.progress || 0
  }
}

function isDirty(): boolean {
  const base = defaultForm()
  return form.goal !== base.goal || form.result !== base.result
    || form.analysis !== base.analysis || form.progress !== base.progress
}

function stashDraft(): void {
  const key = monthKey(props.year, month.value)
  if (isDirty()) drafts.set(key, { ...form })
  else drafts.delete(key)
}

function fill(): void {
  Object.assign(form, drafts.get(monthKey(props.year, month.value)) ?? defaultForm())
}

function close(): void {
  emit('update:modelValue', false)
}

function reload(): void {
  if (!props.keyResult) return
  reviews.value = store.listReviews(props.keyResult.id, props.year)
  fill()
}

watch(
  () => [props.modelValue, props.keyResult?.id, props.year, props.initialMonth] as const,
  ([open]) => {
    if (!open) {
      if (wasOpen) stashDraft()
      wasOpen = false
      return
    }
    if (!props.keyResult) return
    if (draftKrId !== props.keyResult.id) {
      drafts.clear()
      draftKrId = props.keyResult.id
    }
    month.value = props.initialMonth ?? now.getMonth() + 1
    wasOpen = true
    reload()
  },
  { immediate: true }
)

function selectMonth(value: number): void {
  if (value === month.value) return
  stashDraft()
  month.value = value
  fill()
}

function save(): void {
  if (!props.keyResult) return
  stashDraft()
  const items = Array.from(drafts.entries()).map(([key, draft]) => {
    const [year, m] = key.split('-').map(Number)
    return { year, month: m, ...draft }
  })
  store.saveReviews(props.keyResult.id, items)
  drafts.clear()
  reload()
  emit('saved')
}

function remove(): void {
  if (!props.keyResult || !currentReview.value) return
  store.deleteReview(props.keyResult.id, currentReview.value.id)
  drafts.delete(monthKey(props.year, month.value))
  reload()
  emit('saved')
}
</script>

<template>
  <v-dialog :model-value="modelValue" max-width="760" scrollable @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="lg">
      <v-card-title class="d-flex align-center">
        <span>{{ t('review.title') }}</span>
        <span class="text-body-2 text-medium-emphasis ml-3">{{ keyResult?.name || '' }}</span>
        <v-spacer />
        <span class="text-caption text-medium-emphasis">{{ t('review.filledCount', { n: filledCount }) }}</span>
      </v-card-title>
      <v-card-text>
        <div class="d-flex flex-wrap ga-2 mb-4">
          <v-btn
            v-for="option in monthOptions"
            :key="option.month"
            :color="buttonColor(option.month)"
            :variant="buttonVariant(option.month)"
            size="small"
            @click="selectMonth(option.month)"
          >
            <v-icon v-if="buttonIcon(option.month)" :icon="buttonIcon(option.month)" size="14" class="mr-1" />
            {{ option.label }}
            <span v-if="reviewOf(option.month)" class="ml-1 text-caption">· {{ reviewOf(option.month)!.progress }}%</span>
          </v-btn>
        </div>
        <v-alert v-if="hasDraft" type="warning" variant="tonal" density="compact" class="mb-3">
          {{ t('review.unsavedDraft') }}
        </v-alert>
        <v-row dense>
          <v-col cols="12">
            <div class="d-flex align-center ga-4">
              <span class="text-body-2 text-medium-emphasis">{{ t('review.progress') }}</span>
              <v-slider v-model="form.progress" :min="0" :max="100" step="1" hide-details class="flex-grow-1" />
              <span class="text-body-2 font-weight-bold" style="width: 42px; text-align: right">{{ form.progress }}%</span>
            </div>
          </v-col>
          <v-col cols="12">
            <v-textarea v-model="form.goal" :label="t('review.goal')" rows="2" hide-details />
          </v-col>
          <v-col cols="12">
            <v-textarea v-model="form.result" :label="t('review.result')" rows="2" hide-details />
          </v-col>
          <v-col cols="12">
            <v-textarea v-model="form.analysis" :label="t('review.analysis')" rows="3" hide-details />
          </v-col>
        </v-row>
        <p class="text-caption text-medium-emphasis mt-3 mb-0">{{ t('review.hint') }}</p>
      </v-card-text>
      <v-card-actions>
        <v-btn v-if="currentReview" color="error" variant="text" @click="deleteDialog = true">{{ t('review.delete') }}</v-btn>
        <v-spacer />
        <v-btn variant="text" @click="close">{{ t('common.close') }}</v-btn>
        <v-btn color="primary" variant="flat" @click="save">{{ t('review.save') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <ConfirmDialog
    v-model="deleteDialog"
    :title="t('review.confirmTitle')"
    :message="t('review.confirmMessage', { year, month })"
    :confirm-text="t('common.delete')"
    danger
    @confirm="remove"
  />
</template>
