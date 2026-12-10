import { describe, expect, it } from 'vitest'
import { buildCycleRule, defaultCycleRule, nextDueDate, parseCycleRule } from '@/utils/cycle'

describe('cycle rule', () => {
  it('falls back to a valid rule for malformed JSON', () => {
    expect(parseCycleRule('{broken')).toEqual(defaultCycleRule())
  })

  it('computes the next daily occurrence', () => {
    expect(nextDueDate(defaultCycleRule(), '2026-12-06')).toBe('2026-12-07')
  })

  it('computes the next selected weekday', () => {
    const rule = { ...defaultCycleRule(), freq: 'weekdays' as const, weekdays: [1] }
    expect(nextDueDate(rule, '2026-12-06')).toBe('2026-12-07')
  })

  it('clamps monthly occurrences to the last day of the month', () => {
    const rule = { ...defaultCycleRule(), freq: 'monthly' as const, day: 31 }
    expect(nextDueDate(rule, '2026-01-15')).toBe('2026-02-28')
  })

  it('round-trips through the stored JSON string', () => {
    const rule = { ...defaultCycleRule(), freq: 'every_n_days' as const, interval: 3, time: '09:00' }
    expect(parseCycleRule(buildCycleRule(rule))).toEqual(rule)
  })
})
