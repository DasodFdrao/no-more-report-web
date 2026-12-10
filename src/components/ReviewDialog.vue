<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Kr, Review } from '@/types'
import { useOkrStore } from '@/stores/okr'
import ConfirmDialog from './ConfirmDialog.vue'

const props = defineProps<{
  modelValue: boolean
  year: number
  kr: Kr | null
  initialMonth?: number
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  saved: []
}>()

const store = useOkrStore()
const { t } = useI18n()
const month = ref(1)
const reviews = ref<Review[]>([])
const form = reactive({ goal: '', result: '', analysis: '', nextGoal: '' })
const deleteDialog = ref(false)

const filledCount = computed(() => reviews.value.filter((review) => review.result.trim()).length)
const currentReview = computed(() => reviews.value.find((review) => review.month === month.value))

function close(): void {
  emit('update:modelValue', false)
}

function fill(): void {
  form.goal = currentReview.value?.goal || ''
  form.result = currentReview.value?.result || ''
  form.analysis = currentReview.value?.analysis || ''
  form.nextGoal = currentReview.value?.nextGoal || ''
}

function reload(): void {
  if (!props.kr) return
  reviews.value = store.listReviews(props.year, props.kr.id)
  fill()
}

watch(
  () => [props.modelValue, props.kr?.id, props.year] as const,
  () => {
    if (!props.modelValue || !props.kr) return
    month.value = props.initialMonth || 1
    reload()
  },
  { immediate: true }
)

function selectMonth(value: number): void {
  month.value = value
  fill()
}

function save(): void {
  if (!props.kr) return
  store.saveReview({
    year: props.year,
    month: month.value,
    krId: props.kr.id,
    goal: form.goal,
    result: form.result,
    analysis: form.analysis,
    nextGoal: form.nextGoal
  })
  reload()
  emit('saved')
}

function remove(): void {
  if (!currentReview.value) return
  store.deleteReview(currentReview.value.id)
  reload()
  emit('saved')
}
</script>

<template>
  <v-dialog :model-value="modelValue" max-width="760" scrollable @update:model-value="emit('update:modelValue', $event)">
    <v-card rounded="lg">
      <v-card-title class="d-flex align-center">
        <span>{{ t('review.title') }}</span>
        <span class="text-body-2 text-medium-emphasis ml-3">{{ kr?.name || '' }}</span>
        <v-spacer />
        <span class="text-caption text-medium-emphasis">{{ t('review.filledCount', { n: filledCount }) }}</span>
      </v-card-title>
      <v-card-text>
        <div class="d-flex flex-wrap ga-2 mb-4">
          <v-btn
            v-for="value in 12"
            :key="value"
            :color="reviews.find((review) => review.month === value)?.result?.trim() ? 'primary' : 'default'"
            :variant="reviews.find((review) => review.month === value)?.result?.trim() ? 'tonal' : 'outlined'"
            size="small"
            @click="selectMonth(value)"
          >
            {{ t('review.month', { n: value }) }}
          </v-btn>
        </div>
        <v-row dense>
          <v-col cols="12">
            <v-textarea v-model="form.goal" :label="t('review.goal')" rows="2" hide-details />
          </v-col>
          <v-col cols="12">
            <v-textarea v-model="form.result" :label="t('review.result')" rows="2" hide-details />
          </v-col>
          <v-col cols="12">
            <v-textarea v-model="form.analysis" :label="t('review.analysis')" rows="3" hide-details />
          </v-col>
          <v-col cols="12">
            <v-textarea v-model="form.nextGoal" :label="t('review.nextGoal')" rows="2" hide-details />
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
