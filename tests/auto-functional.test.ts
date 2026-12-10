// 端到端流程验证：按 spec 的实体链路（领域 → 目标 → 关键结果 → 项目 → 任务 → 复盘）
// 串起 store 的确定性行为；界面呈现与交互仍需人工验收。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { STORAGE_KEY, useOkrStore } from '@/stores/okr'
import { defaultCycleRule } from '@/utils/cycle'

beforeEach(() => {
  setActivePinia(createPinia())
})

function emptyStore() {
  const store = useOkrStore()
  store.importSnapshot({
    dataVersion: 1,
    defaultYear: 2026,
    years: [2026],
    areas: [],
    goals: [],
    projects: [],
    keyResults: [],
    tasks: []
  })
  return store
}

describe('端到端：建立与管理一条完整工作链路', () => {
  it('领域、目标、关键结果、项目、任务、复盘之间的引用与编号保持一致', () => {
    const store = emptyStore()
    const area = store.addArea({ name: '事业', letter: 'W', icon: 'mdi-briefcase-outline', color: '#4f46e5' })
    const goal = store.addGoal({ name: '完成年度核心项目', areaId: area.id, year: 2026 })
    const kr = store.addKeyResult({ name: '发布 3 个应用', goalId: goal.id, year: 2026 })
    const project = store.addProject({ name: '任务看板', code: 'TKB' })
    const task = store.addTask({
      title: '整理需求清单',
      projectId: project.id,
      krId: kr.id,
      dueDate: '2026-12-20',
      checklist: [{ text: '列出需求', done: false }, { text: '评审', done: false }]
    })

    expect([goal.code, kr.code, task.code]).toEqual(['O-W1', 'O-W1-KR1', 'TKB-001'])

    store.toggleChecklistItem(task.id, 0, true)
    const card = store.getBoard(2026).tasks.find((item) => item.id === task.id)!
    expect([card.area, card.krCode, card.projectCode, card.displayProgress]).toEqual(['事业', 'O-W1-KR1', 'TKB', 50])

    store.saveReview({
      keyResultId: kr.id,
      year: 2026,
      month: 12,
      goal: '发布 3 个应用',
      result: '完成 2 个',
      analysis: '节奏偏慢',
      progress: 60
    })

    const dashboard = store.getDashboard(2026)
    expect([dashboard.total, dashboard.reviewPending, dashboard.taskTotal]).toEqual([1, 0, 1])
    expect(store.findKeyResult(kr.id)!.progress).toBe(60)
    expect(store.listReviews(kr.id, 2026)).toHaveLength(1)
  })

  it('删除目标时清空任务对关键结果的引用但保留任务；删除项目需先转移任务', () => {
    const store = emptyStore()
    const area = store.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = store.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = store.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    const project = store.addProject({ name: '项目', code: 'PRJ' })
    const task = store.addTask({ title: '任务', krId: kr.id, projectId: project.id })

    expect(() => store.deleteProject(project.id)).toThrow('仍有任务关联该项目')
    store.deleteGoal(goal.id)
    expect(store.findKeyResult(kr.id)).toBeUndefined()
    expect(store.findTask(task.id)!.krId).toBe('')
    expect(store.findTask(task.id)!.projectId).toBe(project.id)
  })

  it('年份切换后看板与总览只统计当年数据', () => {
    const store = emptyStore()
    const area = store.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const g26 = store.addGoal({ name: '今年目标', areaId: area.id, year: 2026 })
    const g27 = store.addGoal({ name: '明年目标', areaId: area.id, year: 2027 })
    store.addKeyResult({ name: '今年 KR', goalId: g26.id, year: 2026 })
    store.addKeyResult({ name: '明年 KR', goalId: g27.id, year: 2027 })

    store.setActiveYear(2027)
    expect(store.activeYear).toBe(2027)
    expect(store.years).toEqual([2026, 2027])
    expect(store.getDashboard(2027).total).toBe(1)
    expect(store.getDashboard(2026).total).toBe(1)
  })

  it('循环任务完成后刷新到未开始，只更新完成日而不是写入到期日', () => {
    const store = emptyStore()
    const task = store.addTask({ title: '每天喝水', type: '循环任务', cycleRule: defaultCycleRule() })
    store.setTaskStatus(task.id, '已完成')
    const updated = store.findTask(task.id)!
    expect(updated.status).toBe('未开始')
    expect(updated.lastCompletedAt).toBeTruthy()
    expect(updated.dueDate).toBe('')
    expect(updated.doneDate).toBe('')
  })

  it('导出的备份可原样导入并整体替换当前数据', () => {
    const store = emptyStore()
    const area = store.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    store.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const backup = store.exportSnapshot()

    store.clearAll()
    expect(store.goals).toHaveLength(0)
    store.importSnapshot(backup)
    expect(store.goals).toHaveLength(1)
    expect(store.areas[0].name).toBe('事业')
  })
})

describe('本地存储', () => {
  let memory: Map<string, string>

  beforeEach(() => {
    memory = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value) },
      removeItem: (key: string) => { memory.delete(key) },
      clear: () => memory.clear()
    })
    setActivePinia(createPinia())
  })

  afterEach(() => vi.unstubAllGlobals())

  it('数据变更写入 workbench:v1，重新挂载后可读回', () => {
    const store = useOkrStore()
    store.clearAll()
    const area = store.addArea({ name: '持久领域', letter: 'P', icon: '', color: '' })
    store.addGoal({ name: '持久目标', areaId: area.id, year: 2026 })
    expect(memory.get(STORAGE_KEY)).toContain('持久目标')

    setActivePinia(createPinia())
    const reloaded = useOkrStore()
    expect(reloaded.goals.some((goal) => goal.name === '持久目标')).toBe(true)
  })

  it('本地数据非法 JSON 时回退为空快照而不是示例数据', () => {
    memory.set(STORAGE_KEY, '{broken')
    setActivePinia(createPinia())
    const store = useOkrStore()
    expect(store.areas).toHaveLength(0)
    expect(store.goals).toHaveLength(0)
  })
})
