import type { CycleFreq, CycleRule } from '@/types'
import { isLastDayOfMonth, pad2, weekdayOf } from './date'

const VALID_FREQ: CycleFreq[] = ['daily', 'weekly', 'weekdays', 'monthly', 'every_n_days']

export function defaultCycleRule(): CycleRule {
  return { freq: 'daily', weekdays: [], days: [1], interval: 1, time: '' }
}

export function isValidCycleRule(value: unknown): value is CycleRule {
  if (!value || typeof value !== 'object') return false
  const rule = value as Partial<CycleRule>
  if (!VALID_FREQ.includes(rule.freq as CycleFreq)) return false
  if (!Array.isArray(rule.weekdays) || !rule.weekdays.every((n) => Number.isInteger(n) && n >= 1 && n <= 7)) return false
  if (!Array.isArray(rule.days) || !rule.days.every((n) => Number.isInteger(n) && n >= 0 && n <= 31)) return false
  if (!Number.isInteger(rule.interval) || (rule.interval as number) < 1 || (rule.interval as number) > 1000) return false
  if (typeof rule.time !== 'string') return false
  // weekdays / monthly 的必选项不得为空，非法快照在导入边界即被拒绝（cycle-rules 规格）
  if (rule.freq === 'weekdays' && rule.weekdays.length === 0) return false
  if (rule.freq === 'monthly' && rule.days.length === 0) return false
  return true
}

// cycleRule 在快照中存对象；兼容早期以 JSON 字符串 + 单个 day 存储的数据。
export function toCycleRule(value: unknown): CycleRule | null {
  if (isValidCycleRule(value)) return value as CycleRule
  if (typeof value !== 'string' || !value) return null
  try {
    const raw = JSON.parse(value) as Record<string, unknown>
    const legacyDay = typeof raw.day === 'number' ? raw.day : undefined
    const candidate = { ...raw, days: Array.isArray(raw.days) ? raw.days : (legacyDay !== undefined ? [legacyDay] : raw.days) }
    return isValidCycleRule(candidate) ? (candidate as CycleRule) : null
  } catch {
    return null
  }
}

function atStartOfDay(iso: string): Date | null {
  const date = new Date(`${iso}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

function matchesMonthDay(date: Date, days: number[]): boolean {
  return days.includes(date.getDate()) || (days.includes(0) && isLastDayOfMonth(date))
}

// 今日匹配用于循环任务进入今日聚焦：仅在起算日当天及之后按周期命中；完成当天不再出现。
export function matchesCycleToday(rule: CycleRule, today: string, lastCompletedAt = '', startDate = ''): boolean {
  const date = atStartOfDay(today)
  if (!date) return false
  // 完成当天视为已完成，不重复出现在聚焦（P0-3）
  if (lastCompletedAt && lastCompletedAt.slice(0, 10) === today) return false
  // 起算日之后才开始匹配，避免创建前的日期误命中
  if (startDate && today < startDate.slice(0, 10)) return false
  switch (rule.freq) {
    case 'daily':
      return true
    case 'weekdays':
      return rule.weekdays.includes(weekdayOf(date))
    case 'monthly':
      return matchesMonthDay(date, rule.days)
    case 'weekly': {
      // 本自然周尚未完成则每天提醒；完成后到期日跳至下周一，不再匹配。
      if (!lastCompletedAt) return true
      const completed = atStartOfDay(lastCompletedAt.slice(0, 10))
      if (!completed) return true
      const monday = new Date(date)
      monday.setDate(monday.getDate() - (weekdayOf(date) - 1))
      return completed < monday
    }
    case 'every_n_days': {
      // 以起算日为基准，每 interval 天命中一次；起算日不因完成而改变。
      const base = atStartOfDay(startDate.slice(0, 10))
      if (!base || rule.interval < 1) return false
      const days = Math.round((date.getTime() - base.getTime()) / 86400000)
      return days >= 0 && days % rule.interval === 0
    }
  }
}

export interface CycleLabels {
  daily: string
  weekly: string
  weekdays: string
  monthly: string
  everyNDays: string
  weekday: (day: number) => string
  lastDay: string
}

export function cycleLabel(rule: CycleRule, labels: CycleLabels): string {
  switch (rule.freq) {
    case 'daily':
      return labels.daily
    case 'weekly':
      return labels.weekly
    case 'weekdays':
      return labels.weekdays.replace('{days}', rule.weekdays.map((d) => labels.weekday(d)).join('/'))
    case 'monthly':
      return labels.monthly.replace('{days}', rule.days.map((d) => (d === 0 ? labels.lastDay : String(d))).join('/'))
    case 'every_n_days':
      return labels.everyNDays.replace('{interval}', String(rule.interval))
  }
}

export function formatTime(value: string): string {
  return value ? pad2(Number(value.slice(0, 2)) || 0) : ''
}
