import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOkrStore } from '@/stores/okr'
import { buildCycleRule, defaultCycleRule, nextDueDate, parseCycleRule } from '@/utils/cycle'
import { todayISO } from '@/utils/date'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('OKR store', () => {
  it('keeps KR and task data related and syncs progress from completed tasks', () => {
    const store = useOkrStore()
    store.clearAll()
    const kr = store.addKr({ name: '测试 KR', year: 2030, area: '事业' })
    const first = store.addTask({ title: '任务一', krId: kr.id, status: '待开始' })
    store.addTask({ title: '任务二', krId: kr.id, status: '已完成' })

    expect(store.getBoard(2030).tasks).toHaveLength(2)
    expect(store.syncKrProgress(kr.id)).toBe(50)
    expect(store.items.find((item) => item.id === kr.id)?.progress).toBe(50)

    store.deleteTask(first.id)
    expect(store.getKrTasks(kr.id)).toHaveLength(1)
  })

  it('counts only reviews that contain a result', () => {
    const store = useOkrStore()
    store.clearAll()
    const kr = store.addKr({ name: '复盘 KR', year: 2031 })
    store.saveReview({ year: 2031, month: 1, krId: kr.id, goal: '目标', result: '已完成', analysis: '' })
    store.saveReview({ year: 2031, month: 2, krId: kr.id, goal: '目标', result: '', analysis: '待补充' })

    expect(store.listReviews(2031, kr.id)).toHaveLength(2)
    expect(store.reviewedCount(2031, kr.id)).toBe(1)
  })

  it('refreshes a cyclic task instead of leaving it completed', () => {
    const store = useOkrStore()
    store.clearAll()
    const rule = { ...defaultCycleRule(), freq: 'daily' as const }
    const task = store.addTask({ title: '每天喝水', type: '循环任务', cycleRule: buildCycleRule(rule) })

    store.setTaskStatus(task.id, '已完成')
    const updated = store.tasks.find((item) => item.id === task.id)

    expect(updated?.status).toBe('待开始')
    expect(updated?.dueDate).toBe(nextDueDate(parseCycleRule(buildCycleRule(rule)), todayISO()))
    expect(updated?.lastCompletedAt).toBe(todayISO())
  })

  it('rejects invalid backup files and accepts valid ones', () => {
    const store = useOkrStore()
    expect(() => store.importSnapshot({ hello: 'world' })).toThrow()
    const backup = store.exportSnapshot()
    backup.items = []
    store.importSnapshot(backup)
    expect(store.items).toHaveLength(0)
  })
})
