import { describe, expect, it } from 'vitest'
import { isLastTwoDaysOfMonth, isOverdue, toISODate } from '@/utils/date'

describe('date utils', () => {
  it('月末最后两天判定（含闰年 2 月）', () => {
    expect(isLastTwoDaysOfMonth(new Date(2026, 11, 30))).toBe(true)
    expect(isLastTwoDaysOfMonth(new Date(2026, 11, 31))).toBe(true)
    expect(isLastTwoDaysOfMonth(new Date(2026, 11, 29))).toBe(false)
    expect(isLastTwoDaysOfMonth(new Date(2024, 1, 28))).toBe(true)
    expect(isLastTwoDaysOfMonth(new Date(2024, 1, 29))).toBe(true)
    expect(isLastTwoDaysOfMonth(new Date(2024, 1, 27))).toBe(false)
  })

  it('逾期判定：到期日早于今天且未完成未取消', () => {
    expect(isOverdue('2026-12-07', '未开始', '2026-12-08')).toBe(true)
    expect(isOverdue('2026-12-08', '进行中', '2026-12-08')).toBe(false)
    expect(isOverdue('2026-12-07', '已完成', '2026-12-08')).toBe(false)
    expect(isOverdue('2026-12-07', '已取消', '2026-12-08')).toBe(false)
    expect(isOverdue('', '未开始', '2026-12-08')).toBe(false)
  })

  it('日期格式化为 YYYY-MM-DD', () => {
    expect(toISODate(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})
