import { describe, expect, it } from 'vitest'
import { cycleLabel, defaultCycleRule, isValidCycleRule, matchesCycleToday } from '@/utils/cycle'
import zhCN from '@/i18n/zh-CN'

const labels = {
  daily: zhCN.cycle.daily,
  weekly: zhCN.cycle.weekly,
  weekdays: zhCN.cycle.weekdays,
  monthly: zhCN.cycle.monthly,
  everyNDays: zhCN.cycle.everyNDays,
  weekday: (day: number) => zhCN.weekday[String(day) as keyof typeof zhCN.weekday],
  lastDay: zhCN.cycle.lastDay
}

describe('cycle rule', () => {
  it('默认规则为每天、日期集合为 1 号、间隔 1 天', () => {
    expect(defaultCycleRule()).toEqual({ freq: 'daily', weekdays: [], days: [1], interval: 1, time: '' })
  })

  it('非法规则被拒绝，weekdays / monthly 空选项也被拒绝（FIX-12）', () => {
    expect(isValidCycleRule({ ...defaultCycleRule(), freq: 'yearly' })).toBe(false)
    expect(isValidCycleRule({ ...defaultCycleRule(), interval: 0 })).toBe(false)
    expect(isValidCycleRule({ ...defaultCycleRule(), weekdays: [8] })).toBe(false)
    expect(isValidCycleRule({ ...defaultCycleRule(), freq: 'weekdays', weekdays: [] })).toBe(false)
    expect(isValidCycleRule({ ...defaultCycleRule(), freq: 'monthly', days: [] })).toBe(false)
    expect(isValidCycleRule(defaultCycleRule())).toBe(true)
    expect(isValidCycleRule({ ...defaultCycleRule(), freq: 'weekdays', weekdays: [1, 3, 5] })).toBe(true)
    expect(isValidCycleRule({ ...defaultCycleRule(), freq: 'monthly', days: [1, 0] })).toBe(true)
  })

  it('今日匹配：daily 恒真，every_n_days 按起算日间隔命中且起算日不因完成改变', () => {
    expect(matchesCycleToday(defaultCycleRule(), '2026-12-08')).toBe(true)
    const everyN = { ...defaultCycleRule(), freq: 'every_n_days' as const, interval: 3 }
    expect(matchesCycleToday(everyN, '2026-12-08', '', '2026-12-02')).toBe(true) // 相差 6 天
    expect(matchesCycleToday(everyN, '2026-12-08', '', '2026-12-03')).toBe(false) // 相差 5 天
    expect(matchesCycleToday(everyN, '2026-12-08')).toBe(false) // 无起算日不命中
    expect(matchesCycleToday(everyN, '2026-12-11', '2026-12-08', '2026-12-02')).toBe(true) // 完成后仍按原起算日推算
  })

  it('今日匹配：完成当天不再出现，起算日之前的日期不命中', () => {
    expect(matchesCycleToday(defaultCycleRule(), '2026-12-08', '2026-12-08')).toBe(false)
    expect(matchesCycleToday(defaultCycleRule(), '2026-12-08', '', '2026-12-09')).toBe(false)
  })

  it('今日匹配：weekdays 按星期、monthly 按日期，小月不存在的日期不命中', () => {
    expect(matchesCycleToday({ ...defaultCycleRule(), freq: 'weekdays', weekdays: [2] }, '2026-12-08')).toBe(true)
    expect(matchesCycleToday({ ...defaultCycleRule(), freq: 'weekdays', weekdays: [1] }, '2026-12-08')).toBe(false)
    expect(matchesCycleToday({ ...defaultCycleRule(), freq: 'monthly', days: [8] }, '2026-12-08')).toBe(true)
    expect(matchesCycleToday({ ...defaultCycleRule(), freq: 'monthly', days: [0] }, '2028-02-29')).toBe(true)
    expect(matchesCycleToday({ ...defaultCycleRule(), freq: 'monthly', days: [31] }, '2026-02-28')).toBe(false)
  })

  it('今日匹配：weekly 本周未完成时每天提醒，完成后不再出现', () => {
    const rule = { ...defaultCycleRule(), freq: 'weekly' as const }
    expect(matchesCycleToday(rule, '2026-12-09', '2026-12-01')).toBe(true) // 上周完成
    expect(matchesCycleToday(rule, '2026-12-09', '2026-12-08')).toBe(false) // 本周完成
  })

  it('规则预览显示选中项与中文星期、最后一天（FIX-05）', () => {
    expect(cycleLabel({ ...defaultCycleRule(), freq: 'weekdays', weekdays: [1, 3, 5] }, labels)).toBe('每周 一/三/五')
    expect(cycleLabel({ ...defaultCycleRule(), freq: 'monthly', days: [1, 15, 0] }, labels)).toBe('每月 1/15/最后一天')
    expect(cycleLabel({ ...defaultCycleRule(), freq: 'every_n_days', interval: 3 }, labels)).toBe('每 3 天')
  })
})
