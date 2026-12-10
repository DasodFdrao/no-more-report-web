import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOkrStore } from '@/stores/okr'
import { checklistStat, isHighPriority } from '@/utils/area'
import type { TaskWithContext } from '@/types'

beforeEach(() => {
  setActivePinia(createPinia())
})

function emptyStore() {
  const store = useOkrStore()
  store.importSnapshot({
    dataVersion: 1,
    defaultYear: 2030,
    years: [2030],
    areas: [],
    goals: [],
    projects: [],
    keyResults: [],
    tasks: []
  })
  return store
}

function context(task: Partial<TaskWithContext>): TaskWithContext {
  return {
    id: 't',
    code: 'T-001',
    title: '任务',
    projectId: '',
    krId: '',
    status: '未开始',
    progress: 0,
    priority: '🌟🌟🌟',
    startDate: '',
    dueDate: '',
    doneDate: '',
    note: '',
    type: '专项任务',
    cycleRule: null,
    checklist: [],
    lastCompletedAt: '',
    displayStatus: '未开始',
    areaId: '',
    area: '',
    krName: '',
    krCode: '',
    goalId: '',
    projectName: '',
    projectCode: '',
    checklistDone: 0,
    checklistTotal: 0,
    displayProgress: 0,
    ...task
  }
}

describe('清单与优先级工具', () => {
  it('清单完成比例由勾选数推导，循环任务固定为 0', () => {
    const task = context({
      checklist: [
        { text: 'A', done: true },
        { text: 'B', done: false },
        { text: 'C', done: false }
      ]
    })
    expect(checklistStat(task)).toEqual({ done: 1, total: 3, percent: 33 })
    expect(checklistStat(context({ type: '循环任务', checklist: [{ text: 'A', done: true }] }))).toEqual({ done: 0, total: 0, percent: 0 })
  })

  it('四星及以上视为高优先级', () => {
    expect(isHighPriority('🌟🌟🌟')).toBe(false)
    expect(isHighPriority('🌟🌟🌟🌟')).toBe(true)
    expect(isHighPriority('🌟🌟🌟🌟🌟')).toBe(true)
  })
})

describe('任务卡片显示进度', () => {
  it('清单任务按勾选推导，无清单专项任务取手动进度，循环任务不显示进度', () => {
    const store = emptyStore()
    const withList = store.addTask({
      title: '清单',
      checklist: [{ text: 'A', done: false }, { text: 'B', done: false }, { text: 'C', done: false }]
    })
    store.toggleChecklistItem(withList.id, 0, true)
    const manual = store.addTask({ title: '手动' })
    store.updateTask(manual.id, { progress: 40 })
    // 循环任务需关联当年关键结果才进看板（P0-4）；未关联的循环任务只在今日聚焦维护
    const area = store.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = store.addGoal({ name: '目标', areaId: area.id, year: 2030 })
    const kr = store.addKeyResult({ name: 'KR', goalId: goal.id, year: 2030 })
    const recurring = store.addTask({ title: '循环', type: '循环任务', progress: 80, krId: kr.id })
    const unlinked = store.addTask({ title: '未关联循环', type: '循环任务' })

    const tasks = store.getBoard(2030).tasks
    expect(tasks.some((task) => task.id === unlinked.id)).toBe(false)
    const find = (id: string) => tasks.find((task) => task.id === id)!
    expect([find(withList.id).displayProgress, find(withList.id).checklistDone, find(withList.id).checklistTotal]).toEqual([33, 1, 3])
    expect(find(manual.id).displayProgress).toBe(40)
    expect(find(recurring.id).displayProgress).toBe(0)
  })

  it('清单任务与循环任务不接受手动调进度', () => {
    const store = emptyStore()
    const withList = store.addTask({ title: '清单', checklist: [{ text: 'A', done: false }] })
    const recurring = store.addTask({ title: '循环', type: '循环任务' })
    store.updateTask(withList.id, { progress: 50 })
    store.updateTask(recurring.id, { progress: 50 })
    expect(store.findTask(withList.id)!.progress).toBe(0)
    expect(store.findTask(recurring.id)!.progress).toBe(0)
  })
})
