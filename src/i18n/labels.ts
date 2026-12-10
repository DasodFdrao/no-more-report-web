import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOkrStore } from '@/stores/okr'
import { KR_STATUSES, TASK_STATUSES, TASK_TYPES, type CycleRule } from '@/types'

// 内置四个领域仍走翻译；用户自建领域直接用保存的名字显示。
const AREA_KEYS: Record<string, string> = {
  事业: 'area.work',
  健康: 'area.health',
  育儿: 'area.parenting',
  生活: 'area.life'
}

const KR_STATUS_KEYS: Record<string, string> = {
  未开始: 'krStatus.notStarted',
  进行中: 'krStatus.inProgress',
  已完成: 'krStatus.done',
  已取消: 'krStatus.cancelled'
}

const TASK_STATUS_KEYS: Record<string, string> = {
  待开始: 'taskStatus.todo',
  进行中: 'taskStatus.inProgress',
  已完成: 'taskStatus.done',
  已取消: 'taskStatus.cancelled'
}

const TASK_TYPE_KEYS: Record<string, string> = {
  专项任务: 'taskType.once',
  循环任务: 'taskType.recurring'
}

const TASK_TYPE_BADGE_KEYS: Record<string, string> = {
  专项任务: 'taskTypeBadge.once',
  循环任务: 'taskTypeBadge.recurring'
}

const FREQ_KEYS: Record<string, string> = {
  daily: 'cycle.daily',
  weekly: 'cycle.weekly',
  weekdays: 'cycle.weekdays',
  monthly: 'cycle.monthly',
  every_n_days: 'cycle.everyNDays'
}

export function useLabels() {
  const { t } = useI18n()
  const store = useOkrStore()

  const area = (value: string): string => (AREA_KEYS[value] ? t(AREA_KEYS[value]) : value)
  const krStatus = (value: string): string => t(KR_STATUS_KEYS[value] || 'krStatus.notStarted')
  const taskStatus = (value: string): string => t(TASK_STATUS_KEYS[value] || 'taskStatus.todo')
  const taskType = (value: string): string => t(TASK_TYPE_KEYS[value] || 'taskType.once')
  const taskTypeBadge = (value: string): string => t(TASK_TYPE_BADGE_KEYS[value] || 'taskTypeBadge.once')
  const weekday = (value: number | string): string => t(`weekday.${value}`)

  const findArea = (name: string) => store.areas.find((item) => item.name === name)
  const areaIcon = (name: string): string => findArea(name)?.icon || 'mdi-format-list-bulleted-square'
  const areaColor = (name: string): string => findArea(name)?.color || '#64748b'
  // 卡片样式由 CSS 变量驱动，自定义领域不再依赖写死的 class
  const areaStyle = (name: string): Record<string, string> => {
    const color = areaColor(name)
    return { '--area-color': color, '--area-soft': `${color}18` }
  }

  // 存储层用中文枚举值，模板里不直接写这些字面量，统一走判定函数。
  const isRecurring = (type: string): boolean => type === TASK_TYPES[1]
  const isDone = (status: string): boolean => status === '已完成'
  const isCancelled = (status: string): boolean => status === '已取消'
  const isInProgress = (status: string): boolean => status === '进行中'

  const cycleLabel = (rule: CycleRule): string => {
    switch (rule.freq) {
      case 'daily':
        return t('cycle.daily')
      case 'weekly':
        return t('cycle.weekly')
      case 'weekdays': {
        const days = rule.weekdays.map((d) => weekday(d)).filter(Boolean).join('/') || t('cycle.specifyDay')
        return t('cycle.weekdays', { days })
      }
      case 'monthly':
        return t('cycle.monthly', { day: rule.day })
      case 'every_n_days':
        return t('cycle.everyNDays', { interval: rule.interval })
      default:
        return t('cycle.recurring')
    }
  }

  // 下拉选项：title 为翻译后的文案，value 仍为存储值。
  const areaItems = computed(() => store.areas.map((item) => ({ value: item.name, title: area(item.name) })))
  const krStatusItems = KR_STATUSES.map((value) => ({ value, title: krStatus(value) }))
  const taskStatusItems = TASK_STATUSES.map((value) => ({ value, title: taskStatus(value) }))
  const taskTypeItems = TASK_TYPES.map((value) => ({ value, title: taskType(value) }))
  const freqItems = Object.entries(FREQ_KEYS).map(([value, key]) => ({ value, title: t(key) }))
  const weekdayItems = [1, 2, 3, 4, 5, 6, 7].map((value) => ({ value, title: t('cycle.weekdayOption', { day: weekday(value) }) }))

  return {
    t,
    area,
    areaIcon,
    areaColor,
    areaStyle,
    krStatus,
    taskStatus,
    taskType,
    taskTypeBadge,
    weekday,
    isRecurring,
    isDone,
    isCancelled,
    isInProgress,
    cycleLabel,
    areaItems,
    krStatusItems,
    taskStatusItems,
    taskTypeItems,
    freqItems,
    weekdayItems
  }
}
