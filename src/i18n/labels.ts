import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOkrStore } from '@/stores/okr'
import { KR_STATUSES, TASK_STATUSES, TASK_TYPES, type CycleRule } from '@/types'
import { cycleLabel, type CycleLabels } from '@/utils/cycle'

// 状态值是中文枚举，i18n 键为英文，需显式映射，避免出现 status.未开始 这类键名
export const STATUS_KEYS: Record<string, string> = {
  未开始: 'status.notStarted',
  进行中: 'status.inProgress',
  已完成: 'status.done',
  已取消: 'status.cancelled'
}

export function useLabels() {
  const { t } = useI18n()
  const store = useOkrStore()

  const status = (value: string): string => {
    const key = STATUS_KEYS[value]
    return key ? t(key) : value
  }
  const taskType = (value: string): string => t(value === '循环任务' ? 'taskType.recurring' : 'taskType.special')
  const taskTypeBadge = (value: string): string => t(value === '循环任务' ? 'taskTypeBadge.recurring' : 'taskTypeBadge.special')
  const weekday = (value: number | string): string => t(`weekday.${value}`)

  const areaById = (id: string) => store.areas.find((item) => item.id === id)
  const areaIcon = (id: string): string => areaById(id)?.icon || 'mdi-format-list-bulleted-square'
  const areaColor = (id: string): string => areaById(id)?.color || '#64748b'
  const areaStyle = (id: string): Record<string, string> => {
    const color = areaColor(id)
    return { '--area-color': color, '--area-soft': `${color}18` }
  }

  const isRecurring = (type: string): boolean => type === TASK_TYPES[1]
  const isDone = (value: string): boolean => value === '已完成'
  const isCancelled = (value: string): boolean => value === '已取消'
  const isInProgress = (value: string): boolean => value === '进行中'

  const cycleLabels: CycleLabels = {
    daily: t('cycle.daily'),
    weekly: t('cycle.weekly'),
    weekdays: t('cycle.weekdays'),
    monthly: t('cycle.monthly'),
    everyNDays: t('cycle.everyNDays'),
    weekday,
    lastDay: t('cycle.lastDay')
  }
  const ruleLabel = (rule: CycleRule): string => cycleLabel(rule, cycleLabels)

  const areaItems = computed(() => store.areas.map((item) => ({ value: item.id, title: `${item.letter} · ${item.name}` })))
  const statusItems = KR_STATUSES.map((value) => ({ value, title: status(value) }))
  const taskStatusItems = TASK_STATUSES.map((value) => ({ value, title: status(value) }))
  const taskTypeItems = TASK_TYPES.map((value) => ({ value, title: taskType(value) }))
  const freqItems = [
    { value: 'daily', title: t('cycle.daily') },
    { value: 'weekly', title: t('cycle.weekly') },
    { value: 'weekdays', title: t('cycle.freqWeekdays') },
    { value: 'monthly', title: t('cycle.freqMonthly') },
    { value: 'every_n_days', title: t('cycle.everyNDaysLabel') }
  ]
  const weekdayItems = [1, 2, 3, 4, 5, 6, 7].map((value) => ({ value, title: t('cycle.weekdayOption', { day: weekday(value) }) }))
  const monthDayItems = [
    ...Array.from({ length: 31 }, (_, i) => i + 1).map((value) => ({ value, title: t('cycle.dayOption', { day: value }) })),
    { value: 0, title: t('cycle.lastDay') }
  ]

  return {
    t,
    status,
    taskType,
    taskTypeBadge,
    weekday,
    areaById,
    areaIcon,
    areaColor,
    areaStyle,
    isRecurring,
    isDone,
    isCancelled,
    isInProgress,
    ruleLabel,
    areaItems,
    statusItems,
    taskStatusItems,
    taskTypeItems,
    freqItems,
    weekdayItems,
    monthDayItems
  }
}
