import type { CycleFreq, CycleRule } from '@/types'
import { pad2, toISODate } from './date'

const VALID_FREQ: CycleFreq[] = ['daily', 'weekly', 'weekdays', 'monthly', 'every_n_days']

export function defaultCycleRule(): CycleRule {
  return { freq: 'daily', weekdays: [], day: 1, interval: 1, time: '' }
}

export function parseCycleRule(value?: string): CycleRule {
  const fallback = defaultCycleRule()
  if (!value) return fallback
  try {
    const parsed = JSON.parse(value) as Partial<CycleRule>
    const freq = VALID_FREQ.includes(parsed.freq as CycleFreq) ? (parsed.freq as CycleFreq) : fallback.freq
    return {
      freq,
      weekdays: Array.isArray(parsed.weekdays) ? parsed.weekdays.map(Number).filter(Boolean) : [],
      day: Math.min(31, Math.max(1, Number(parsed.day) || 1)),
      interval: Math.max(1, Number(parsed.interval) || 1),
      time: typeof parsed.time === 'string' ? parsed.time : ''
    }
  } catch {
    return fallback
  }
}

export function buildCycleRule(rule: CycleRule): string {
  return JSON.stringify({
    freq: rule.freq,
    weekdays: rule.weekdays.map(Number).filter(Boolean),
    day: Number(rule.day) || 1,
    interval: Number(rule.interval) || 1,
    time: rule.time || ''
  })
}

export function nextDueDate(rule: CycleRule, from = toISODate(new Date())): string {
  const current = new Date(`${from}T00:00:00`)
  if (Number.isNaN(current.getTime())) return from

  const next = new Date(current)
  switch (rule.freq) {
    case 'daily':
      next.setDate(next.getDate() + 1)
      break
    case 'weekly':
      next.setDate(next.getDate() + 7)
      break
    case 'weekdays': {
      const selected = rule.weekdays.length ? rule.weekdays : [1, 2, 3, 4, 5]
      for (let step = 1; step <= 7; step += 1) {
        const candidate = new Date(current)
        candidate.setDate(current.getDate() + step)
        const weekday = candidate.getDay() || 7
        if (selected.includes(weekday)) {
          candidate.setHours(0, 0, 0, 0)
          return `${toISODate(candidate)}${rule.time ? ` ${rule.time}` : ''}`
        }
      }
      break
    }
    case 'monthly': {
      const target = new Date(current.getFullYear(), current.getMonth() + 1, 1)
      const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
      target.setDate(Math.min(rule.day, lastDay))
      return `${toISODate(target)}${rule.time ? ` ${rule.time}` : ''}`
    }
    case 'every_n_days':
      next.setDate(next.getDate() + rule.interval)
      break
  }

  return `${toISODate(next)}${rule.time ? ` ${rule.time}` : ''}`
}

export function timeLabel(value: string): string {
  return value ? pad2(Number(value.slice(0, 2)) || 0) : ''
}
