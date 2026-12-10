import { describe, expect, it } from 'vitest'
import { isLastTwoDaysOfMonth } from '@/utils/date'

describe('isLastTwoDaysOfMonth', () => {
  it('matches the last two calendar days of a 31-day month', () => {
    expect(isLastTwoDaysOfMonth(new Date(2026, 11, 30))).toBe(true)
    expect(isLastTwoDaysOfMonth(new Date(2026, 11, 31))).toBe(true)
    expect(isLastTwoDaysOfMonth(new Date(2026, 11, 29))).toBe(false)
  })

  it('handles the last two days of a leap-year February', () => {
    expect(isLastTwoDaysOfMonth(new Date(2024, 1, 28))).toBe(true)
    expect(isLastTwoDaysOfMonth(new Date(2024, 1, 29))).toBe(true)
    expect(isLastTwoDaysOfMonth(new Date(2024, 1, 27))).toBe(false)
  })
})
