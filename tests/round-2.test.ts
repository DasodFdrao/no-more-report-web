import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { orderReviewSaves, useOkrStore } from '@/stores/okr'
import { defaultCycleRule } from '@/utils/cycle'
import { IMPORT_FAILED_MESSAGE, parseBackup } from '@/utils/backup'
import { krYearOptions, todayISO } from '@/utils/date'

beforeEach(() => {
  setActivePinia(createPinia())
})

afterEach(() => {
  vi.useRealTimers()
})

function emptyStore(year = 2026) {
  const store = useOkrStore()
  store.importSnapshot({
    dataVersion: 1,
    defaultYear: year,
    years: [year],
    areas: [],
    goals: [],
    projects: [],
    keyResults: [],
    tasks: []
  })
  return store
}

describe('第 2 轮修复回归', () => {
  it('FIX-01 新增与弹窗编辑把循环任务设为已完成，均按循环完成处理', () => {
    const s = emptyStore()
    const created = s.addTask({ title: '新增即完成', type: '循环任务', status: '已完成', cycleRule: defaultCycleRule() })
    expect(created.status).toBe('未开始')
    expect(created.doneDate).toBe('')
    expect(created.dueDate).toBe('')
    expect(created.lastCompletedAt).toBe(todayISO())
    expect(s.getFocusTasks(todayISO()).map((t) => t.id)).not.toContain(created.id)

    const edited = s.addTask({ title: '弹窗改完成', type: '循环任务', cycleRule: defaultCycleRule() })
    s.updateTask(edited.id, { status: '已完成', title: '改名' })
    const updated = s.findTask(edited.id)!
    expect(updated.title).toBe('改名')
    expect(updated.status).toBe('未开始')
    expect(updated.doneDate).toBe('')
    expect(updated.dueDate).toBe('')
    expect(updated.lastCompletedAt).toBe(todayISO())
    expect(s.getFocusTasks(todayISO()).map((t) => t.id)).not.toContain(edited.id)
  })

  it('FIX-02 乱序数组下改领域代号保留原序号，KR 只换前缀；移动 KR 取最大序号 + 1', () => {
    const s = emptyStore()
    s.importSnapshot({
      dataVersion: 1,
      defaultYear: 2026,
      years: [2026],
      areas: [
        { id: 'a-e', name: '育儿', letter: 'E', icon: '', color: '' },
        { id: 'a-w', name: '事业', letter: 'W', icon: '', color: '' }
      ],
      // 数组顺序与编号顺序不一致
      goals: [
        { id: 'g3', year: 2026, areaId: 'a-e', code: 'O-E2', name: '目标二' },
        { id: 'g1', year: 2026, areaId: 'a-e', code: 'O-E1', name: '目标一' },
        { id: 'gw', year: 2026, areaId: 'a-w', code: 'O-W1', name: '事业目标' }
      ],
      projects: [],
      keyResults: [
        { id: 'kr1', year: 2026, goalId: 'g1', code: 'O-E1-KR1', status: '未开始', progress: 0, monthlyReview: false, reviews: [] },
        { id: 'kr3', year: 2026, goalId: 'g1', code: 'O-E1-KR3', status: '未开始', progress: 0, monthlyReview: false, reviews: [] },
        { id: 'krw1', year: 2026, goalId: 'gw', code: 'O-W1-KR1', status: '未开始', progress: 0, monthlyReview: false, reviews: [] }
      ],
      tasks: []
    })
    s.updateArea('a-e', { letter: 'D' })
    expect([s.findGoal('g3')!.code, s.findGoal('g1')!.code]).toEqual(['O-D2', 'O-D1'])
    expect([s.findKeyResult('kr1')!.code, s.findKeyResult('kr3')!.code]).toEqual(['O-D1-KR1', 'O-D1-KR3'])

    s.updateKeyResult('kr3', { goalId: 'gw' })
    expect(s.findKeyResult('kr3')!.code).toBe('O-W1-KR2')
    expect(s.findKeyResult('kr1')!.code).toBe('O-D1-KR1')
    expect(s.findKeyResult('krw1')!.code).toBe('O-W1-KR1')
  })

  it('FIX-03 编辑已完成任务仅改标题时完成日不变，改为非完成时清空', () => {
    const s = emptyStore()
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 10))
    const task = s.addTask({ title: '原始', status: '已完成' })
    expect(task.doneDate).toBe('2026-01-10')

    vi.setSystemTime(new Date(2026, 5, 20))
    s.updateTask(task.id, { title: '改名', status: '已完成' })
    expect(s.findTask(task.id)!.doneDate).toBe('2026-01-10')
    s.updateTask(task.id, { status: '进行中' })
    expect(s.findTask(task.id)!.doneDate).toBe('')
  })

  it('FIX-04 monthlyReview 按当前自然月判定，保存其他月份不影响，跨月后重置', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 15)) // 2026-11
    const s = emptyStore(2026)
    const area = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })

    s.saveReview({ keyResultId: kr.id, year: 2026, month: 11, goal: '', result: '11 月完成', analysis: '', progress: 60 })
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(true)

    s.saveReview({ keyResultId: kr.id, year: 2026, month: 10, goal: '', result: '10 月完成', analysis: '', progress: 40 })
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(true)
    expect(s.findKeyResult(kr.id)!.progress).toBe(40)

    vi.setSystemTime(new Date(2026, 11, 1)) // 跨到 2026-12
    expect(s.getDashboard(2026).reviewPending).toBe(1)
    // 重新读取快照时按当前月重算，不滞留旧标记
    s.importSnapshot(s.exportSnapshot())
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(false)

    s.saveReview({ keyResultId: kr.id, year: 2026, month: 12, goal: '', result: '12 月完成', analysis: '', progress: 70 })
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(true)
    const december = s.findKeyResult(kr.id)!.reviews.find((r) => r.month === 12)!
    s.deleteReview(kr.id, december.id)
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(false)
    expect(s.findKeyResult(kr.id)!.progress).toBe(60) // 回滚到剩余最近一条（11 月）复盘
  })

  it('FIX-06 新建含清单专项任务立即按勾选比例计算进度，切为循环任务清零', () => {
    const s = emptyStore()
    const task = s.addTask({ title: '清单', checklist: [
      { text: 'A', done: true }, { text: 'B', done: true }, { text: 'C', done: false }
    ] })
    expect(task.progress).toBe(67)
    s.updateTask(task.id, { type: '循环任务' })
    expect(s.findTask(task.id)!.progress).toBe(0)
  })

  it('FIX-07 非法 JSON 与非法快照统一提示，数据保持不变', () => {
    const s = emptyStore()
    s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    expect(() => parseBackup('{broken')).toThrow(IMPORT_FAILED_MESSAGE)
    expect(IMPORT_FAILED_MESSAGE).toBe('文件内容不是有效的备份')
    expect(() => s.importSnapshot(parseBackup('{broken'))).toThrow('文件内容不是有效的备份')
    expect(s.areas).toHaveLength(1)
  })

  it('FIX-10 领域重命名为空保持原名，重名仍抛错', () => {
    const s = emptyStore()
    s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    s.addArea({ name: '健康', letter: 'H', icon: '', color: '' })
    const id = s.areas[0].id
    s.updateArea(id, { name: '   ' })
    expect(s.findArea(id)!.name).toBe('事业')
    expect(() => s.updateArea(id, { name: '健康' })).toThrow('领域名称已存在')
  })

  it('FIX-11 今日聚焦排序把无到期日的循环任务排在专项任务之后', () => {
    const s = emptyStore()
    const today = todayISO()
    const overdue = s.addTask({ title: '逾期', dueDate: '2000-01-01' })
    const dueToday = s.addTask({ title: '今天', dueDate: today })
    const recurring = s.addTask({ title: '每天', type: '循环任务', cycleRule: defaultCycleRule() })
    expect(s.getFocusTasks(today).map((t) => t.id)).toEqual([overdue.id, dueToday.id, recurring.id])
  })

  it('FIX-12 空 weekdays / days 的快照被导入校验拒绝', () => {
    const s = emptyStore()
    const base = s.exportSnapshot()
    const task = { ...base.tasks[0], id: 'bad', code: 'T-999', type: '循环任务' as const, startDate: todayISO(), dueDate: '' }
    const badWeekdays = { ...base, tasks: [{ ...task, cycleRule: { ...defaultCycleRule(), freq: 'weekdays' as const, weekdays: [] } }] }
    const badDays = { ...base, tasks: [{ ...task, cycleRule: { ...defaultCycleRule(), freq: 'monthly' as const, days: [] } }] }
    expect(() => s.importSnapshot(badWeekdays)).toThrow('文件内容不是有效的备份')
    expect(() => s.importSnapshot(badDays)).toThrow('文件内容不是有效的备份')
  })

  it('FIX-08 编辑弹窗保存无清单专项任务进度可落库，含清单仍以清单为准', () => {
    const s = emptyStore()
    const manual = s.addTask({ title: '无清单', progress: 0 })
    s.updateTask(manual.id, { progress: 40 })
    expect(s.findTask(manual.id)!.progress).toBe(40)
    const withList = s.addTask({ title: '含清单', progress: 40, checklist: [
      { text: 'A', done: true }, { text: 'B', done: false }
    ] })
    s.updateTask(withList.id, { progress: 90, checklist: withList.checklist })
    expect(s.findTask(withList.id)!.progress).toBe(50)
    const recurring = s.addTask({ title: '循环', type: '循环任务', cycleRule: defaultCycleRule() })
    s.updateTask(recurring.id, { progress: 40 })
    expect(s.findTask(recurring.id)!.progress).toBe(0)
  })

  it('FIX-13 内置示例按运行年份平移 defaultYear / years / 业务年份', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2031, 4, 1))
    setActivePinia(createPinia())
    const s = useOkrStore()
    expect(s.activeYear).toBe(2031)
    expect(s.years).toEqual([2031])
    expect(s.exportSnapshot().defaultYear).toBe(2031)
    expect(s.goals.every((goal) => goal.year === 2031)).toBe(true)
    expect(s.keyResults.every((kr) => kr.year === 2031)).toBe(true)
    expect(s.tasks[0].startDate.startsWith('2031-')).toBe(true)
  })
})

describe('第 3 轮人工测试修复回归', () => {
  it('PROJ-009 / PROJ-010 项目列表与看板项目筛选均按代号升序且包含无任务项目', () => {
    const s = emptyStore()
    s.addProject({ name: '待启动项目', code: 'NEW' })
    s.addProject({ name: 'no-more-expiry', code: 'NME' })
    s.addProject({ name: '工作台改版', code: 'WEB' })
    expect(s.getBoard().projects.map((p) => p.code)).toEqual(['NEW', 'NME', 'WEB'])
  })

  it('可先为新一年创建目标，再为该年目标创建关键结果', () => {
    const s = emptyStore()
    const nextYear = new Date().getFullYear() + 1
    const area = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = s.addGoal({ name: '新年度目标', areaId: area.id, year: nextYear })
    expect(goal.code).toBe('O-W1')
    expect(s.years).toContain(nextYear)
    const kr = s.addKeyResult({ name: '新年度关键结果', goalId: goal.id, year: nextYear })
    expect(kr.code).toBe('O-W1-KR1')
    expect(s.goalsForYear(nextYear, area.id)).toHaveLength(1)
  })

  it('清单反复勾选后完成标记与进度始终一致', () => {
    const s = emptyStore()
    const task = s.addTask({
      title: '清单任务',
      checklist: [{ text: 'A', done: false }, { text: 'B', done: false }]
    })
    for (let i = 0; i < 5; i += 1) {
      s.toggleChecklistItem(task.id, 0, true)
      expect(s.findTask(task.id)!.progress).toBe(50)
      expect(s.getBoard().tasks.find((item) => item.id === task.id)).toMatchObject({ checklistDone: 1, displayProgress: 50 })
      s.toggleChecklistItem(task.id, 0, false)
      expect(s.findTask(task.id)!.progress).toBe(0)
      expect(s.getBoard().tasks.find((item) => item.id === task.id)).toMatchObject({ checklistDone: 0, displayProgress: 0 })
    }
  })

  it('月末下月目标提醒检查下月当月目标，12 月不提示', () => {
    const s = emptyStore(2030)
    const area = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2030 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2030, status: '进行中' })

    const novEnd = new Date(2030, 10, 30)
    expect(s.getNextGoalKrs(2030, novEnd).map((k) => k.id)).toContain(kr.id)
    s.saveReview({ keyResultId: kr.id, year: 2030, month: 12, goal: '12 月目标', result: '', analysis: '', progress: 0 })
    expect(s.getNextGoalKrs(2030, novEnd).map((k) => k.id)).not.toContain(kr.id)

    expect(s.getNextGoalKrs(2030, new Date(2030, 11, 30))).toEqual([])
  })

  it('年份下拉上限为当前年加一，不受快照中超出上限的年份影响（KR-012）', () => {
    expect(krYearOptions([2025, 2026, 2027, 2028], 2026)).toEqual([2025, 2026, 2027])
    expect(krYearOptions([], 2026)).toEqual([2026, 2027])
  })

  it('批量保存复盘时全部落库，当前自然月最后写入以保持进度口径', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2030, 10, 30))
    try {
      const s = emptyStore(2030)
      const area = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
      const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2030 })
      const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2030, status: '进行中' })
      const items = [
        { year: 2030, month: 11, goal: '11 月目标', result: '11 月完成', analysis: '', progress: 90 },
        { year: 2030, month: 2, goal: '2 月目标', result: '2 月完成', analysis: '', progress: 40 },
        { year: 2030, month: 1, goal: '1 月目标', result: '1 月完成', analysis: '', progress: 20 }
      ]
      expect(orderReviewSaves(items).map((item) => item.month)).toEqual([1, 2, 11])
      s.saveReviews(kr.id, items)
      expect(s.listReviews(kr.id, 2030).map((review) => review.month)).toEqual([1, 2, 11])
      expect(s.findKeyResult(kr.id)!.progress).toBe(90)
      expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})
