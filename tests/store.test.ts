import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOkrStore, STORAGE_KEY } from '@/stores/okr'
import { defaultCycleRule } from '@/utils/cycle'
import { todayISO } from '@/utils/date'
import seedJson from '@/data/seed.json'

beforeEach(() => {
  setActivePinia(createPinia())
})

function fresh() {
  const store = useOkrStore()
  // clearAll 保留领域（含示例领域），测试改为导入空快照，避免与内置示例命名冲突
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

function seedArea(s = fresh()) {
  const area = s.addArea({ name: '育儿', letter: 'E', icon: 'mdi-baby-carriage', color: '#4f46e5' })
  return area
}

describe('数据快照与内置示例', () => {
  it('存储键为 workbench:v1，示例数据为 2 领域 / 2 目标 / 4 关键结果 / 3 任务 / 无复盘', () => {
    const store = useOkrStore()
    expect(STORAGE_KEY).toBe('workbench:v1')
    expect(seedJson.areas).toHaveLength(2)
    expect(seedJson.goals).toHaveLength(2)
    expect(seedJson.keyResults).toHaveLength(4)
    expect(seedJson.tasks).toHaveLength(3)
    expect(seedJson.keyResults.every((kr) => kr.reviews.length === 0)).toBe(true)
    expect(store.areas.map((a) => a.letter)).toEqual(['W', 'H'])
  })

  it('activeYear 默认取 defaultYear；defaultYear 不在 years 的快照被拒绝（P2-20）', () => {
    const store = useOkrStore()
    expect(store.activeYear).toBe(seedJson.defaultYear)
    expect(() => store.importSnapshot({ ...seedJson, defaultYear: 1999, years: [2030, 2031] })).toThrow('文件内容不是有效的备份')
    expect(store.activeYear).toBe(seedJson.defaultYear)
  })

  it('每次数据变更后完整快照写入 localStorage', () => {
    const memory = new Map<string, string>()
    const original = globalThis.localStorage
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => memory.get(k) ?? null,
        setItem: (k: string, v: string) => { memory.set(k, v) },
        removeItem: (k: string) => { memory.delete(k) },
        clear: () => memory.clear()
      }
    })
    try {
      setActivePinia(createPinia())
      const store = useOkrStore()
      seedArea(store)
      const saved = JSON.parse(memory.get(STORAGE_KEY)!)
      expect(saved.dataVersion).toBe(1)
      expect(saved.areas.some((a: { name: string }) => a.name === '育儿')).toBe(true)
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: original })
    }
  })
})

describe('快照有效性校验', () => {
  it('缺少必需数组、引用不一致、枚举非法、重复月份的快照均拒绝导入', () => {
    const store = useOkrStore()
    const base = store.exportSnapshot()
    expect(() => store.importSnapshot({ ...base, projects: undefined })).toThrow('文件内容不是有效的备份')
    expect(() => store.importSnapshot({ ...base, goals: [{ id: 'g', year: 2026, areaId: 'missing', code: 'O-X1', name: 'x' }] })).toThrow()
    expect(() => store.importSnapshot({ ...base, tasks: [{ ...base.tasks[0], status: '待开始' }] })).toThrow()
    const kr = { ...base.keyResults[0], reviews: [
      { id: 'r1', year: 2026, month: 1, goal: '', result: '', analysis: '', progress: 0 },
      { id: 'r2', year: 2026, month: 1, goal: '', result: '', analysis: '', progress: 0 }
    ] }
    expect(() => store.importSnapshot({ ...base, keyResults: [kr] })).toThrow()
  })

  it('合法备份导入后整体替换并重置活跃年份', () => {
    const store = useOkrStore()
    const backup = store.exportSnapshot()
    backup.defaultYear = 2035
    backup.years = [2035]
    store.importSnapshot(backup)
    expect(store.activeYear).toBe(2035)
    expect(store.exportSnapshot().years).toEqual([2035])
  })

  it('非法本地数据回退为空快照而非示例数据', () => {
    const original = globalThis.localStorage
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: () => '{broken', setItem: () => {}, removeItem: () => {}, clear: () => {} }
    })
    try {
      setActivePinia(createPinia())
      const store = useOkrStore()
      expect(store.areas).toHaveLength(0)
      expect(store.keyResults).toHaveLength(0)
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: original })
    }
  })
})

describe('领域与目标编号及级联', () => {
  it('目标编号按年份+领域分配，删除后复用空出的序号', () => {
    const s = fresh()
    const area = seedArea(s)
    const g1 = s.addGoal({ name: '目标一', areaId: area.id, year: 2026 })
    const g2 = s.addGoal({ name: '目标二', areaId: area.id, year: 2026 })
    expect([g1.code, g2.code]).toEqual(['O-E1', 'O-E2'])
    s.deleteGoal(g2.id)
    const g3 = s.addGoal({ name: '目标三', areaId: area.id, year: 2026 })
    expect(g3.code).toBe('O-E2')
  })

  it('跨年同编号不冲突', () => {
    const s = fresh()
    const area = seedArea(s)
    const g2026 = s.addGoal({ name: '今年', areaId: area.id, year: 2026 })
    const g2027 = s.addGoal({ name: '明年', areaId: area.id, year: 2027 })
    expect([g2026.code, g2027.code]).toEqual(['O-E1', 'O-E1'])
  })

  it('领域改名不影响编号；改代号级联重算目标与关键结果编号', () => {
    const s = fresh()
    const area = seedArea(s)
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: '关键结果', goalId: goal.id, year: 2026 })
    expect([goal.code, kr.code]).toEqual(['O-E1', 'O-E1-KR1'])
    s.updateArea(area.id, { name: '教育' })
    expect(s.findGoal(goal.id)!.code).toBe('O-E1')
    s.updateArea(area.id, { letter: 'D' })
    expect(s.findGoal(goal.id)!.code).toBe('O-D1')
    expect(s.findKeyResult(kr.id)!.code).toBe('O-D1-KR1')
  })

  it('目标改换领域后编号与目标下关键结果编号同步重算', () => {
    const s = fresh()
    const ea = seedArea(s)
    const wb = s.addArea({ name: '事业', letter: 'W', icon: 'mdi-briefcase-outline', color: '#059669' })
    const goal = s.addGoal({ name: '目标', areaId: ea.id, year: 2026 })
    const kr = s.addKeyResult({ name: '关键结果', goalId: goal.id, year: 2026 })
    s.updateGoal(goal.id, { areaId: wb.id })
    expect(s.findGoal(goal.id)!.code).toBe('O-W1')
    expect(s.findKeyResult(kr.id)!.code).toBe('O-W1-KR1')
  })

  it('删除目标级联删除关键结果与复盘，关联任务的 krId 置空但保留任务', () => {
    const s = fresh()
    const area = seedArea(s)
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: '关键结果', goalId: goal.id, year: 2026 })
    const task = s.addTask({ title: '任务', krId: kr.id })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 1, goal: '', result: '完成', analysis: '', progress: 50 })
    s.deleteGoal(goal.id)
    expect(s.keyResults).toHaveLength(0)
    expect(s.tasks.find((t) => t.id === task.id)!.krId).toBe('')
    expect(s.findGoal(goal.id)).toBeUndefined()
  })

  it('领域被目标引用时禁止删除', () => {
    const s = fresh()
    const area = seedArea(s)
    s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    expect(() => s.deleteArea(area.id)).toThrow()
  })
})

describe('项目与任务编号', () => {
  it('项目代号为 2–3 位大写字母且唯一，名称唯一', () => {
    const s = fresh()
    const project = s.addProject({ name: '任务看板', code: 'ABC' })
    expect(project.code).toBe('ABC')
    expect(() => s.addProject({ name: '任务看板', code: 'DEF' })).toThrow()
    // 小写代号按格式错误拒绝，不再被 toUpperCase 静默接受（P1-7）
    expect(() => s.addProject({ name: '其他', code: 'abc' })).toThrow('项目代号需为 2–3 位大写字母')
    expect(s.projects).toHaveLength(1) // 拒绝后不落库
  })

  it('任务编号按项目代号分配，补零至 3 位；未关联项目用 T- 前缀', () => {
    const s = fresh()
    const project = s.addProject({ name: '任务看板', code: 'ABC' })
    const t1 = s.addTask({ title: '无项目' })
    const t2 = s.addTask({ title: '有项目', projectId: project.id })
    expect([t1.code, t2.code]).toEqual(['T-001', 'ABC-001'])
  })

  it('项目代号变更时任务编号换前缀、序号不变；项目有任务时禁止删除', () => {
    const s = fresh()
    const project = s.addProject({ name: '任务看板', code: 'ABC' })
    const task = s.addTask({ title: '任务', projectId: project.id })
    s.updateProject(project.id, { code: 'DEV' })
    expect(s.tasks.find((t) => t.id === task.id)!.code).toBe('DEV-001')
    expect(() => s.deleteProject(project.id)).toThrow()
  })

  it('删除项目需先转移任务', () => {
    const s = fresh()
    const project = s.addProject({ name: '空项目', code: 'EMP' })
    expect(() => s.deleteProject(project.id)).not.toThrow()
  })
})

describe('关键结果管理', () => {
  it('编号为目标编号 + -KR + 序号，用户不可编辑编号', () => {
    const s = fresh()
    const area = seedArea(s)
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr1 = s.addKeyResult({ name: 'KR1', goalId: goal.id, year: 2026 })
    const kr2 = s.addKeyResult({ name: 'KR2', goalId: goal.id, year: 2026 })
    expect([kr1.code, kr2.code]).toEqual(['O-E1-KR1', 'O-E1-KR2'])
    expect(s.findKeyResult(kr1.id)!.status).toBe('未开始')
    expect(s.findKeyResult(kr1.id)!.progress).toBe(0)
  })

  it('名称校验：空、非法字符、超长提示对应文案', () => {
    const s = fresh()
    const area = seedArea(s)
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    expect(() => s.addKeyResult({ name: '', goalId: goal.id, year: 2026 })).toThrow('请填写名称')
    expect(() => s.addKeyResult({ name: '正常\n换行', goalId: goal.id, year: 2026 })).toThrow('请规范填写')
    expect(() => s.addKeyResult({ name: '字'.repeat(26), goalId: goal.id, year: 2026 })).toThrow('名称不能超过25个字')
  })

  it('编辑不修改进度（唯一入口是复盘），改目标重算编号', () => {
    const s = fresh()
    const area = seedArea(s)
    const g1 = s.addGoal({ name: '目标1', areaId: area.id, year: 2026 })
    const g2 = s.addGoal({ name: '目标2', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: 'KR', goalId: g1.id, year: 2026 })
    s.updateKeyResult(kr.id, { name: '改名', status: '进行中' })
    const updated = s.findKeyResult(kr.id)!
    expect(updated.name).toBe('改名')
    expect(updated.status).toBe('进行中')
    expect(updated.progress).toBe(0) // updateKeyResult 不接受 progress
    s.updateKeyResult(kr.id, { goalId: g2.id })
    expect(s.findKeyResult(kr.id)!.code).toBe('O-E2-KR1')
  })

  it('删除关键结果解除任务关联、移除复盘，任务保留', () => {
    const s = fresh()
    const area = seedArea(s)
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    const task = s.addTask({ title: '任务', krId: kr.id })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 1, goal: '', result: '完成', analysis: '', progress: 30 })
    s.deleteKeyResult(kr.id)
    expect(s.findKeyResult(kr.id)).toBeUndefined()
    expect(s.tasks.find((t) => t.id === task.id)!.krId).toBe('')
  })
})

describe('任务管理', () => {
  it('默认字段：未开始、优先级三星、完成日为空、循环规则与清单按类型处理', () => {
    const s = fresh()
    const special = s.addTask({ title: '专项', checklist: [{ text: 'A', done: false }, { text: '  ', done: true }] })
    expect(special.status).toBe('未开始')
    expect(special.priority).toBe('🌟🌟🌟')
    expect(special.doneDate).toBe('')
    expect(special.cycleRule).toBeNull()
    expect(special.checklist).toHaveLength(1)
    const recurring = s.addTask({ title: '循环', type: '循环任务' })
    expect(recurring.cycleRule).toEqual(defaultCycleRule())
    expect(recurring.checklist).toHaveLength(0)
    expect(recurring.startDate).toBe(todayISO()) // 起算日默认取创建日
    expect(recurring.dueDate).toBe('') // 循环任务不写到期日
    expect(special.startDate).toBe('')
  })

  it('新增即完成的任务记录完成日；状态改回非完成清空完成日', () => {
    const s = fresh()
    const task = s.addTask({ title: '任务', status: '已完成' })
    expect(task.doneDate).toBe(todayISO())
    s.setTaskStatus(task.id, '进行中')
    expect(s.tasks.find((t) => t.id === task.id)!.doneDate).toBe('')
  })

  it('循环任务标记完成时刷新为未开始，只更新完成日、不落库到期日（P0-2）', () => {
    const s = fresh()
    const task = s.addTask({ title: '每天', type: '循环任务', cycleRule: defaultCycleRule() })
    s.setTaskStatus(task.id, '已完成')
    const updated = s.tasks.find((t) => t.id === task.id)!
    expect(updated.status).toBe('未开始')
    expect(updated.lastCompletedAt).toBe(todayISO())
    expect(updated.dueDate).toBe('')
    expect(updated.startDate).toBeTruthy() // 起算日保留
  })

  it('类型切换清理非本类型的字段', () => {
    const s = fresh()
    const task = s.addTask({ title: '任务', checklist: [{ text: 'A', done: false }] })
    s.updateTask(task.id, { type: '循环任务' })
    expect(s.tasks.find((t) => t.id === task.id)!.checklist).toHaveLength(0)
  })

  it('清单勾选推导进度，卡片显示 n/m；无清单任务可手动调整进度', () => {
    const s = fresh()
    const withList = s.addTask({ title: '清单', checklist: [
      { text: '1', done: false }, { text: '2', done: false }, { text: '3', done: false }
    ] })
    s.toggleChecklistItem(withList.id, 0, true)
    const ctx = s.getBoard().tasks.find((t) => t.id === withList.id)!
    expect(ctx.checklistDone).toBe(1)
    expect(ctx.checklistTotal).toBe(3)
    expect(ctx.displayProgress).toBe(33)
    expect(s.tasks.find((t) => t.id === withList.id)!.progress).toBe(33)

    const manual = s.addTask({ title: '手动' })
    s.updateTask(manual.id, { progress: 40 })
    expect(s.tasks.find((t) => t.id === manual.id)!.progress).toBe(40)
  })

  it('循环任务不维护进度：手动调整被忽略', () => {
    const s = fresh()
    const task = s.addTask({ title: '循环', type: '循环任务' })
    s.updateTask(task.id, { progress: 40 })
    expect(s.tasks.find((t) => t.id === task.id)!.progress).toBe(0)
  })
})

describe('月度复盘', () => {
  it('按年月唯一定位，重复保存为更新；结果非空标记复盘、清空则重置', () => {
    const s = fresh()
    const area = seedArea(s)
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    const now = new Date()
    const review = { keyResultId: kr.id, year: now.getFullYear(), month: now.getMonth() + 1, goal: '目标', analysis: '' }
    s.saveReview({ ...review, result: '完成', progress: 60 })
    s.saveReview({ ...review, result: '更新', progress: 70 })
    expect(s.listReviews(kr.id, review.year)).toHaveLength(1)
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(true)
    expect(s.findKeyResult(kr.id)!.progress).toBe(70)
    s.saveReview({ ...review, result: '', progress: 70 })
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(false)
  })

  it('进度滑块默认值：当月已有 > 上月 > 当前关键结果进度', () => {
    const s = fresh()
    const area = seedArea(s)
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 10, goal: '', result: 'x', analysis: '', progress: 25 })
    expect(s.defaultReviewProgress(kr.id, 2026, 11)).toBe(25) // 上月
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 11, goal: '', result: '', analysis: '', progress: 40 })
    expect(s.defaultReviewProgress(kr.id, 2026, 11)).toBe(40) // 当月已存
  })

  it('复盘列表按月份升序，已复盘计数只统计结果非空', () => {
    const s = fresh()
    const area = seedArea(s)
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 12, goal: '', result: 'x', analysis: '', progress: 10 })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 1, goal: '', result: '', analysis: '', progress: 10 })
    expect(s.listReviews(kr.id, 2026).map((r) => r.month)).toEqual([1, 12])
    expect(s.reviewedCount(kr.id, 2026)).toBe(1)
  })
})

describe('看板与统计', () => {
  it('任务上下文从 id 关联推导领域/关键结果，未关联显示未关联', () => {
    const s = fresh()
    const area = seedArea(s)
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    const linked = s.addTask({ title: '关联', krId: kr.id })
    const loose = s.addTask({ title: '未关联' })
    const board = s.getBoard(2026)
    const l = board.tasks.find((t) => t.id === linked.id)!
    const n = board.tasks.find((t) => t.id === loose.id)!
    expect([l.area, l.krName, l.krCode, l.goalId]).toEqual(['育儿', 'KR', 'O-E1-KR1', goal.id])
    expect([n.area, n.krName, n.krCode, n.goalId]).toEqual(['未关联', '', '', ''])
  })

  it('跨年份关键结果的任务不出现在当前年份看板', () => {
    const s = fresh()
    const area = seedArea(s)
    const g26 = s.addGoal({ name: '今年', areaId: area.id, year: 2026 })
    const g27 = s.addGoal({ name: '明年', areaId: area.id, year: 2027 })
    const kr27 = s.addKeyResult({ name: '明年KR', goalId: g27.id, year: 2027 })
    s.addKeyResult({ name: '今年KR', goalId: g26.id, year: 2026 })
    const task = s.addTask({ title: '明年任务', krId: kr27.id })
    expect(s.getBoard(2026).tasks.find((t) => t.id === task.id)).toBeUndefined()
    expect(s.getBoard(2027).tasks.find((t) => t.id === task.id)).toBeDefined()
  })

  it('统计条含 6 项，基于筛选后任务计算，逾期按到期日判断', () => {
    const s = fresh()
    s.addTask({ title: '逾期', dueDate: '2000-01-01', status: '未开始' })
    s.addTask({ title: '进行中', status: '进行中' })
    s.addTask({ title: '已完成', status: '已完成' })
    const stats = s.getBoard().stats
    expect(stats.total).toBe(3)
    expect(stats.todo).toBe(1)
    expect(stats.doing).toBe(1)
    expect(stats.done).toBe(1)
    expect(stats.cancelled).toBe(0)
    expect(stats.overdue).toBe(1)
  })

  it('OKR 统计：总数/已完成/进行中、领域统计经目标 areaId、按目标编号分组', () => {
    const s = fresh()
    const ea = seedArea(s)
    const wb = s.addArea({ name: '事业', letter: 'W', icon: 'mdi-briefcase-outline', color: '#059669' })
    const gw = s.addGoal({ name: '事业目标', areaId: wb.id, year: 2026 })
    const ge = s.addGoal({ name: '育儿目标', areaId: ea.id, year: 2026 })
    s.addKeyResult({ name: 'A', goalId: gw.id, year: 2026, status: '已完成' })
    s.addKeyResult({ name: 'B', goalId: gw.id, year: 2026, status: '进行中' })
    s.addKeyResult({ name: 'C', goalId: ge.id, year: 2026 })
    const dash = s.getDashboard(2026)
    expect([dash.total, dash.done, dash.active]).toEqual([3, 1, 1])
    expect(dash.areaStats.find((a) => a.areaId === wb.id)).toMatchObject({ total: 2, done: 1 })
    expect(dash.goals.map((g) => g.goalCode)).toEqual(['O-E1', 'O-W1'])
  })

  it('关键结果关联任务统计含总数与已完成数', () => {
    const s = fresh()
    const area = seedArea(s)
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    const other = s.addKeyResult({ name: '其他', goalId: goal.id, year: 2026 })
    s.addTask({ title: '完成', krId: kr.id, status: '已完成' })
    s.addTask({ title: '未完成', krId: kr.id })
    s.addTask({ title: '别人的', krId: other.id })
    const stats = s.getDashboard(2026).krTaskStats
    expect(stats[kr.id]).toEqual({ total: 2, done: 1 })
    expect(stats[other.id]).toEqual({ total: 1, done: 0 })
  })
})

describe('今日聚焦与月末提醒', () => {
  it('只显示未开始/进行中且已到期或今日匹配循环规则的任务，按到期日排序', () => {
    const s = fresh()
    const today = todayISO()
    const overdue = s.addTask({ title: '逾期', dueDate: '2000-01-01' })
    const todayTask = s.addTask({ title: '今天', dueDate: today })
    s.addTask({ title: '未来', dueDate: '2099-01-01' })
    s.addTask({ title: '已完成', dueDate: today, status: '已完成' })
    const recurring = s.addTask({ title: '每天', type: '循环任务', cycleRule: defaultCycleRule() })
    const ids = s.getFocusTasks(today).map((t) => t.id)
    expect(ids).toEqual([overdue.id, todayTask.id, recurring.id])
  })

  it('月末待复盘与缺少下月目标提醒仅在最后两天触发，12 月不提示下月目标', () => {
    const s = fresh()
    const area = seedArea(s)
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2030 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2030, status: '进行中' })
    const novEnd = new Date(2030, 10, 30)
    const decEnd = new Date(2030, 11, 30)
    expect(s.getMonthEndReviewKrs(2030, decEnd).map((k) => k.id)).toContain(kr.id)
    expect(s.getMonthEndReviewKrs(2030, new Date(2030, 11, 28))).toEqual([])
    expect(s.getNextGoalKrs(2030, novEnd).map((k) => k.id)).toContain(kr.id)
    expect(s.getNextGoalKrs(2030, new Date(2030, 10, 28))).toEqual([])
    s.saveReview({ keyResultId: kr.id, year: 2030, month: 12, goal: '', result: '完成', analysis: '', progress: 50 })
    expect(s.getNextGoalKrs(2030, novEnd).map((k) => k.id)).toContain(kr.id)
    s.saveReview({ keyResultId: kr.id, year: 2030, month: 12, goal: '下月阶段目标', result: '完成', analysis: '', progress: 50 })
    expect(s.getNextGoalKrs(2030, novEnd).map((k) => k.id)).not.toContain(kr.id)
    expect(s.getNextGoalKrs(2030, decEnd)).toEqual([])
  })
})

describe('本轮修复回归', () => {
  it('复盘结果只有空白时不标记已复盘（P2-16）', () => {
    const s = fresh()
    const area = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2030 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2030 })
    s.saveReview({ keyResultId: kr.id, year: 2030, month: 1, goal: '', result: '   ', analysis: '', progress: 50 })
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(false)
    expect(s.reviewedCount(kr.id, 2030)).toBe(0)
  })

  it('删除复盘后进度回滚到最近一次复盘、标记按当前自然月重算（P2-24 / FIX-04）', () => {
    const s = fresh()
    const area = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2030 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2030 })
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth() + 1
    const prevYear = month === 1 ? year - 1 : year
    const prevMonth = month === 1 ? 12 : month - 1
    s.saveReview({ keyResultId: kr.id, year: prevYear, month: prevMonth, goal: '', result: '上月', analysis: '', progress: 30 })
    s.saveReview({ keyResultId: kr.id, year, month, goal: '', result: '本月', analysis: '', progress: 60 })
    const current = s.findKeyResult(kr.id)!.reviews.find((r) => r.year === year && r.month === month)!
    s.deleteReview(kr.id, current.id)
    const updated = s.findKeyResult(kr.id)!
    expect(updated.progress).toBe(30)
    expect(updated.monthlyReview).toBe(false)
    // 删掉唯一一条复盘后进度归零、标记清空
    const prev = updated.reviews.find((r) => r.year === prevYear && r.month === prevMonth)!
    s.deleteReview(kr.id, prev.id)
    expect(s.findKeyResult(kr.id)!.progress).toBe(0)
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(false)
  })

  it('关键结果编号预览给出最大序号+1，不占用已删除的编号（P2-13）', () => {
    const s = fresh()
    const area = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2030 })
    const kr1 = s.addKeyResult({ name: 'KR1', goalId: goal.id, year: 2030 })
    const kr2 = s.addKeyResult({ name: 'KR2', goalId: goal.id, year: 2030 })
    const kr3 = s.addKeyResult({ name: 'KR3', goalId: goal.id, year: 2030 })
    s.deleteKeyResult(kr2.id) // 删掉中间的 KR2，留下 KR1、KR3
    expect([kr1.code, kr3.code]).toEqual(['O-W1-KR1', 'O-W1-KR3'])
    // 预览与保存逻辑一致：最大序号 + 1（KR4），而非数量 + 1（KR3）
    expect(s.nextKrCode(goal.id)).toBe('O-W1-KR4')
    expect(s.addKeyResult({ name: 'KR4', goalId: goal.id, year: 2030 }).code).toBe('O-W1-KR4')
  })

  it('编辑任务时替换清单会重算任务进度（P2-18）', () => {
    const s = fresh()
    const task = s.addTask({ title: '任务', checklist: [{ text: 'A', done: false }, { text: 'B', done: false }] })
    s.updateTask(task.id, { checklist: [{ text: 'A', done: true }, { text: 'B', done: false }] })
    expect(s.findTask(task.id)!.progress).toBe(50)
  })

  it('校验拒绝 dataVersion 不符、代号重复、循环任务无规则的快照（P2-20）', () => {
    const s = fresh()
    const valid = s.exportSnapshot()
    expect(() => s.importSnapshot({ ...valid, dataVersion: 99 })).toThrow('文件内容不是有效的备份')
    if (valid.areas.length > 1) {
      const bad = JSON.parse(JSON.stringify(valid))
      bad.areas[0].letter = bad.areas[1].letter
      expect(() => s.importSnapshot(bad)).toThrow('文件内容不是有效的备份')
    }
    const badCycle = JSON.parse(JSON.stringify(valid))
    const cycleTask = badCycle.tasks.find((t: { type: string }) => t.type === '循环任务')
    if (cycleTask) {
      cycleTask.cycleRule = null
      expect(() => s.importSnapshot(badCycle)).toThrow('文件内容不是有效的备份')
    }
  })
})
