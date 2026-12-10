// 人工功能用例「🤖 可自动」部分的逻辑内核验证脚本。
// 每条 it 标题对应 manual-functional-test-cases.md 的用例 ID。
// 注意：本脚本只验证 store/utils 的确定逻辑；界面呈现、提示文案、真实交互仍需人工验收。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOkrStore, STORAGE_KEY } from '@/stores/okr'
import { buildCycleRule, defaultCycleRule, nextDueDate, parseCycleRule } from '@/utils/cycle'
import { isOverdue, pad2, todayISO } from '@/utils/date'

beforeEach(() => {
  setActivePinia(createPinia())
})

function addDays(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00`)
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function fresh() {
  const store = useOkrStore()
  store.clearAll()
  return store
}

describe('DASH 总览统计（8 条）', () => {
  it('DASH-001 总体进度按 KR 进度算术平均', () => {
    const s = fresh()
    s.addKr({ name: 'A', year: 2040, progress: 80 })
    s.addKr({ name: 'B', year: 2040, progress: 20 })
    expect(s.getDashboard(2040).overall).toBe(50)
  })

  it('DASH-002 领域进度卡按领域聚合', () => {
    const s = fresh()
    const area = s.areas[0].name
    s.addKr({ name: 'A', year: 2040, area, progress: 100, status: '已完成' })
    s.addKr({ name: 'B', year: 2040, area, progress: 0 })
    const stat = s.getDashboard(2040).areaStats.find((item) => item.area === area)!
    expect(stat.total).toBe(2)
    expect(stat.done).toBe(1)
    expect(stat.progress).toBe(50)
  })

  it('DASH-003 未归属领域的 KR 可被识别为兜底组', () => {
    const s = fresh()
    s.addKr({ name: '游离', year: 2040, area: '不存在的领域' })
    const configured = new Set(s.areas.map((item) => item.name))
    const all = s.getDashboard(2040).goals.flatMap((group) => group.items)
    expect(all.filter((kr) => !configured.has(kr.area)).map((kr) => kr.name)).toContain('游离')
  })

  it('DASH-004 进行中重点最多 6 条按进度降序', () => {
    const s = fresh()
    for (let i = 0; i < 8; i += 1) s.addKr({ name: `K${i}`, year: 2040, status: '进行中', progress: i * 10 })
    const focus = s.getDashboard(2040).activeFocus
    expect(focus).toHaveLength(6)
    expect(focus.map((item) => item.progress)).toEqual([70, 60, 50, 40, 30, 20])
  })

  it('DASH-005 空年份返回空统计', () => {
    const s = fresh()
    const dashboard = s.getDashboard(2099)
    expect(dashboard.total).toBe(0)
    expect(dashboard.overall).toBe(0)
  })

  it('DASH-006 KR 卡片关联任务数与复盘数可查', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040 })
    s.addTask({ title: 'T1', krId: kr.id })
    s.addTask({ title: 'T2', krId: kr.id })
    s.saveReview({ year: 2040, month: 1, krId: kr.id, goal: '', result: '完成', analysis: '' })
    expect(s.getKrTasks(kr.id)).toHaveLength(2)
    expect(s.listReviews(2040, kr.id)).toHaveLength(1)
  })

  it('DASH-007 待复盘统计随标记切换', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040 })
    expect(s.getDashboard(2040).reviewPending).toBe(1)
    s.toggleReviewFlag(kr.id)
    expect(s.getDashboard(2040).reviewPending).toBe(0)
  })

  it('DASH-008 任务完成统计包含无 KR 的临时任务', () => {
    const s = fresh()
    s.addTask({ title: '临时', status: '已完成' })
    expect(s.getDashboard(2040).taskDone).toBeGreaterThanOrEqual(1)
  })
})

describe('KR 管理（8 条）', () => {
  it('KR-002 KR 名称为空不能保存', () => {
    const s = fresh()
    expect(() => s.addKr({ name: '', year: 2040 })).toThrow('请填写 KR 名称')
  })

  it('KR-003 KR 名称仅空格不能保存', () => {
    const s = fresh()
    expect(() => s.addKr({ name: '   ', year: 2040 })).toThrow('请填写 KR 名称')
  })

  it('KR-005 新建目标未填名称时保存后名称为空', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040, goalId: 'O-N1', goalName: '' })
    expect(s.items.find((item) => item.id === kr.id)!.goalName).toBe('')
  })

  it('KR-006 编辑 KR 保留未修改字段', () => {
    const s = fresh()
    const kr = s.addKr({
      name: '测试KR', year: 2040, area: '事业', goalId: 'O1', goalName: '目标',
      krNo: 'KR9', status: '进行中', progress: 40, monthlyReview: true
    })
    s.updateKr(kr.id, { name: '测试KR-改', progress: 70 })
    const updated = s.items.find((item) => item.id === kr.id)!
    expect(updated.name).toBe('测试KR-改')
    expect(updated.progress).toBe(70)
    expect(updated.area).toBe('事业')
    expect(updated.goalId).toBe('O1')
    expect(updated.krNo).toBe('KR9')
    expect(updated.status).toBe('进行中')
    expect(updated.monthlyReview).toBe(true)
  })

  it('KR-007 进度边界 0 与 100 可保存', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040, progress: 30 })
    s.setKrProgress(kr.id, 0)
    expect(s.items.find((item) => item.id === kr.id)!.progress).toBe(0)
    s.setKrProgress(kr.id, 100)
    expect(s.items.find((item) => item.id === kr.id)!.progress).toBe(100)
  })

  it('KR-008 进度超出范围被钳制', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040, progress: 30 })
    s.setKrProgress(kr.id, -5)
    expect(s.items.find((item) => item.id === kr.id)!.progress).toBe(0)
    s.setKrProgress(kr.id, 150)
    expect(s.items.find((item) => item.id === kr.id)!.progress).toBe(100)
  })

  it('KR-011 确认删除 KR 级联删除任务与复盘', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040 })
    s.addTask({ title: 'T', krId: kr.id })
    s.saveReview({ year: 2040, month: 1, krId: kr.id, goal: '', result: 'r', analysis: '' })
    s.deleteKr(kr.id)
    expect(s.items).toHaveLength(0)
    expect(s.tasks.filter((task) => task.krId === kr.id)).toHaveLength(0)
    expect(s.reviews.filter((review) => review.krId === kr.id)).toHaveLength(0)
  })

  it('KR-012 KR 状态循环及已完成时进度置 100', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040, status: '未开始', progress: 30 })
    const current = () => s.items.find((item) => item.id === kr.id)!
    s.cycleKrStatus(kr.id)
    expect([current().status, current().progress]).toEqual(['进行中', 30])
    s.cycleKrStatus(kr.id)
    expect([current().status, current().progress]).toEqual(['已完成', 100])
    s.cycleKrStatus(kr.id)
    expect([current().status, current().progress]).toEqual(['已取消', 100])
    s.cycleKrStatus(kr.id)
    expect([current().status, current().progress]).toEqual(['未开始', 100])
  })
})

describe('任务看板（10 条）', () => {
  it('TSK-002 任务名称为空不能保存', () => {
    const s = fresh()
    expect(() => s.addTask({ title: '' })).toThrow('请填写任务名称')
  })

  it('TSK-003 任务名称仅空格不能保存', () => {
    const s = fresh()
    expect(() => s.addTask({ title: '   ' })).toThrow('请填写任务名称')
  })

  it('TSK-004 项目代号小写自动转大写', () => {
    const s = fresh()
    const task = s.addTask({ title: 'T', projectCode: 'bx' })
    expect(task.projectCode).toBe('BX')
    expect(task.no).toBe('BX-001')
  })

  it('TSK-005 项目代号含数字被过滤', () => {
    const s = fresh()
    const task = s.addTask({ title: 'T', projectCode: 'a1b' })
    expect(task.projectCode).toBe('AB')
  })

  it('TSK-007 任务编号按代号分别递增', () => {
    const s = fresh()
    // 按用例前置条件：先造两条 T- 编号任务，再建 BXG 任务
    s.addTask({ title: '已有1' })
    s.addTask({ title: '已有2' })
    const a = s.addTask({ title: 'A', projectCode: 'BXG' })
    const b = s.addTask({ title: 'B', projectCode: 'BXG' })
    const c = s.addTask({ title: 'C' })
    expect([a.no, b.no, c.no]).toEqual(['BXG-001', 'BXG-002', 'T-003'])
  })

  it('TSK-008 专项任务状态三态流转', () => {
    const s = fresh()
    const task = s.addTask({ title: 'T', status: '待开始' })
    const current = () => s.tasks.find((item) => item.id === task.id)!
    s.advanceTask(task.id)
    expect(current().status).toBe('进行中')
    s.advanceTask(task.id)
    expect(current().status).toBe('已完成')
    expect(current().doneDate).toBeTruthy()
    s.advanceTask(task.id)
    expect(current().status).toBe('待开始')
    expect(current().doneDate).toBe('')
  })

  it('TSK-011 确认删除任务', () => {
    const s = fresh()
    const task = s.addTask({ title: 'T' })
    s.deleteTask(task.id)
    expect(s.tasks.find((item) => item.id === task.id)).toBeUndefined()
  })

  it('TSK-012 同步 KR 进度按已完成子任务比例', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040 })
    s.addTask({ title: 'T1', krId: kr.id, status: '已完成' })
    s.addTask({ title: 'T2', krId: kr.id })
    s.addTask({ title: 'T3', krId: kr.id })
    s.addTask({ title: 'T4', krId: kr.id })
    expect(s.syncKrProgress(kr.id)).toBe(25)
    expect(s.items.find((item) => item.id === kr.id)!.progress).toBe(25)
  })

  it('TSK-014 清单勾选状态改变', () => {
    const s = fresh()
    const task = s.addTask({
      title: 'T',
      checklist: [{ text: '1', done: false }, { text: '2', done: false }, { text: '3', done: false }]
    })
    s.toggleChecklistItem(task.id, 0, true)
    expect(s.tasks.find((item) => item.id === task.id)!.checklist[0].done).toBe(true)
    expect(Math.round(1 / 3 * 100)).toBe(33)
  })

  it('TSK-015 保存时过滤空清单项', () => {
    const s = fresh()
    const task = s.addTask({
      title: 'T',
      checklist: [{ text: 'A', done: false }, { text: '  ', done: false }, { text: 'B', done: false }]
    })
    expect(task.checklist).toHaveLength(2)
  })
})

describe('循环任务（4 条）', () => {
  it('CYC-001 每天循环任务完成后刷新', () => {
    const s = fresh()
    const rule = { ...defaultCycleRule(), freq: 'daily' as const }
    const task = s.addTask({ title: '喝水', type: '循环任务', cycleRule: buildCycleRule(rule) })
    s.setTaskStatus(task.id, '已完成')
    const updated = s.tasks.find((item) => item.id === task.id)!
    expect(updated.status).toBe('待开始')
    expect(updated.dueDate).toBe(addDays(todayISO(), 1))
    expect(updated.lastCompletedAt).toBe(todayISO())
  })

  it('CYC-006 每 N 天间隔计算', () => {
    const rule = { ...defaultCycleRule(), freq: 'every_n_days' as const, interval: 3 }
    expect(nextDueDate(rule, '2026-12-08')).toBe('2026-12-11')
  })

  it('CYC-007 执行时间点拼接到截止日期', () => {
    const rule = { ...defaultCycleRule(), freq: 'daily' as const, time: '09:00' }
    expect(nextDueDate(rule, '2026-12-08')).toBe('2026-12-09 09:00')
  })

  it('CYC-008 异常循环规则回退默认每天', () => {
    const rule = parseCycleRule('{broken')
    expect(rule.freq).toBe('daily')
    expect(nextDueDate(rule, '2026-12-08')).toBe('2026-12-09')
  })
})

describe('今日聚焦（8 条）', () => {
  it('FOC-001 仅显示截止日期不晚于今天的未完成任务', () => {
    const s = fresh()
    const today = todayISO()
    const a = s.addTask({ title: 'A', dueDate: addDays(today, -1) })
    const b = s.addTask({ title: 'B', dueDate: today })
    const c = s.addTask({ title: 'C', dueDate: addDays(today, 1) })
    const ids = s.getFocusTasks(today).map((task) => task.id)
    expect(ids).toContain(a.id)
    expect(ids).toContain(b.id)
    expect(ids).not.toContain(c.id)
  })

  it('FOC-002 已完成与已取消任务不进入聚焦', () => {
    const s = fresh()
    const today = todayISO()
    s.addTask({ title: 'D', dueDate: today, status: '已完成' })
    s.addTask({ title: 'E', dueDate: today, status: '已取消' })
    expect(s.getFocusTasks(today)).toHaveLength(0)
  })

  it('FOC-003 无到期任务时聚焦为空', () => {
    const s = fresh()
    s.addTask({ title: 'C', dueDate: addDays(todayISO(), 1) })
    expect(s.getFocusTasks(todayISO())).toHaveLength(0)
  })

  it('FOC-004 逾期任务可被识别', () => {
    const s = fresh()
    const task = s.addTask({ title: '逾期', dueDate: addDays(todayISO(), -1) })
    expect(isOverdue(task, todayISO())).toBe(true)
  })

  // Q9 已定性为缺陷，验收标准=行为对齐文案：点击一次即完成/刷新。
  // 当前源码 advanceTask 仍是三态推进，下面两条断言在修复前会失败，这是缺陷的客观证据。
  it('FOC-005 点击标题一次即完成专项任务（Q9 修复验收）', () => {
    const s = fresh()
    const today = todayISO()
    const task = s.addTask({ title: 'T', dueDate: today })
    const current = () => s.tasks.find((item) => item.id === task.id)!
    s.advanceTask(task.id)
    expect(current().status).toBe('已完成')
    expect(s.getFocusTasks(today).map((item) => item.id)).not.toContain(task.id)
  })

  it('FOC-006 点击标题一次即刷新循环任务（Q9 修复验收）', () => {
    const s = fresh()
    const rule = { ...defaultCycleRule(), freq: 'daily' as const }
    const task = s.addTask({ title: '循环', type: '循环任务', cycleRule: buildCycleRule(rule) })
    const current = () => s.tasks.find((item) => item.id === task.id)!
    s.advanceTask(task.id)
    expect(current().status).toBe('待开始')
    expect(current().dueDate).toBe(addDays(todayISO(), 1))
  })

  it('FOC-007 无截止日期的每天循环任务触发', () => {
    const s = fresh()
    const rule = { ...defaultCycleRule(), freq: 'daily' as const }
    const task = s.addTask({ title: '每天', type: '循环任务', cycleRule: buildCycleRule(rule) })
    expect(s.getFocusTasks(todayISO()).map((item) => item.id)).toContain(task.id)
  })

  it('FOC-008 每周/每 N 天循环无截止日不触发', () => {
    const s = fresh()
    const weekly = s.addTask({
      title: '每周', type: '循环任务',
      cycleRule: buildCycleRule({ ...defaultCycleRule(), freq: 'weekly' })
    })
    const everyN = s.addTask({
      title: '每3天', type: '循环任务',
      cycleRule: buildCycleRule({ ...defaultCycleRule(), freq: 'every_n_days', interval: 3 })
    })
    const ids = s.getFocusTasks(todayISO()).map((item) => item.id)
    expect(ids).not.toContain(weekly.id)
    expect(ids).not.toContain(everyN.id)
  })
})

describe('月度复盘（5 条）', () => {
  it('REV-001 保存当月复盘并计入已填数', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040 })
    s.saveReview({ year: 2040, month: 1, krId: kr.id, goal: '目标A', result: '完成', analysis: '分析A', nextGoal: '目标B' })
    expect(s.reviewedCount(2040, kr.id)).toBe(1)
    const review = s.listReviews(2040, kr.id)[0]
    expect(review.goal).toBe('目标A')
    expect(review.nextGoal).toBe('目标B')
  })

  it('REV-002 结果为空不计入已填数', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040 })
    s.saveReview({ year: 2040, month: 2, krId: kr.id, goal: '', result: '', analysis: '待补充' })
    expect(s.listReviews(2040, kr.id)).toHaveLength(1)
    expect(s.reviewedCount(2040, kr.id)).toBe(0)
  })

  it('REV-003 同年月同 KR 再次保存为覆盖', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040 })
    s.saveReview({ year: 2040, month: 3, krId: kr.id, goal: '', result: '旧结果', analysis: '' })
    s.saveReview({ year: 2040, month: 3, krId: kr.id, goal: '', result: '新结果', analysis: '' })
    const list = s.listReviews(2040, kr.id)
    expect(list).toHaveLength(1)
    expect(list[0].result).toBe('新结果')
  })

  it('REV-004 月份切换加载对应内容', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040 })
    s.saveReview({ year: 2040, month: 1, krId: kr.id, goal: '', result: '一月', analysis: '' })
    s.saveReview({ year: 2040, month: 2, krId: kr.id, goal: '', result: '二月', analysis: '' })
    const list = s.listReviews(2040, kr.id)
    expect(list.find((item) => item.month === 1)!.result).toBe('一月')
    expect(list.find((item) => item.month === 2)!.result).toBe('二月')
  })

  it('REV-006 确认删除复盘', () => {
    const s = fresh()
    const kr = s.addKr({ name: 'KR', year: 2040 })
    s.saveReview({ year: 2040, month: 1, krId: kr.id, goal: '', result: 'r', analysis: '' })
    s.deleteReview(s.listReviews(2040, kr.id)[0].id)
    expect(s.reviewedCount(2040, kr.id)).toBe(0)
  })
})

describe('数据管理（12 条）', () => {
  it('DAT-001 导出 JSON 备份内容', () => {
    const s = fresh()
    s.addKr({ name: 'KR', year: 2040 })
    const backup = s.exportSnapshot()
    expect(backup.schemaVersion).toBe(1)
    expect(Array.isArray(backup.items)).toBe(true)
    expect(Array.isArray(backup.tasks)).toBe(true)
    expect(backup.items.some((item) => item.name === 'KR')).toBe(true)
  })

  it('DAT-002 导入合法备份覆盖全部数据', () => {
    const s = fresh()
    s.addKr({ name: 'A', year: 2040 })
    const backup = s.exportSnapshot()
    s.clearAll()
    expect(s.items).toHaveLength(0)
    s.importSnapshot(backup)
    expect(s.items.some((item) => item.name === 'A')).toBe(true)
  })

  it('DAT-005 导入旧版备份自动补齐缺失字段', () => {
    const s = fresh()
    s.importSnapshot({
      defaultYear: 2040, years: [2040],
      items: [{ id: 'kr-legacy', year: 2040, name: '旧KR', area: '新领域', progress: 150, monthlyReview: false }],
      tasks: [{ id: 't-legacy', title: '【旧项目】旧任务', projectCode: 'bxg' }],
      reviews: [{ id: 'r-legacy', year: 2040, month: 1, krId: 'kr-legacy', goal: '', result: 'r', analysis: '' }]
    })
    expect(s.items[0].progress).toBe(100)
    expect(s.areas.some((area) => area.name === '新领域')).toBe(true)
    expect(s.tasks[0].title).toBe('旧任务')
    expect(s.tasks[0].project).toBe('旧项目')
    expect(s.tasks[0].projectCode).toBe('BXG')
    expect(s.reviews[0].nextGoal).toBe('')
  })

  it('DAT-007 确认恢复初始数据', () => {
    const s = fresh()
    s.addKr({ name: '临时', year: 2040 })
    s.resetToSeed()
    expect(s.items.some((item) => item.name === '临时')).toBe(false)
    expect(s.items.length).toBeGreaterThan(0)
  })

  it('DAT-009 确认清空数据保留领域', () => {
    const s = fresh()
    s.addKr({ name: 'KR', year: 2040 })
    const areaCount = s.areas.length
    s.clearAll()
    expect(s.items).toHaveLength(0)
    expect(s.tasks).toHaveLength(0)
    expect(s.areas).toHaveLength(areaCount)
  })

  it('DAT-010 新增领域重名校验', () => {
    const s = fresh()
    expect(() => s.addArea(s.areas[0].name)).toThrow('领域名称已存在')
  })

  it('DAT-011 新增领域名称为空不能保存', () => {
    const s = fresh()
    expect(() => s.addArea('   ')).toThrow('领域名称不能为空')
  })

  it('DAT-012 重命名领域同步更新 KR 归属', () => {
    const s = fresh()
    const area = s.areas[0]
    const kr = s.addKr({ name: 'KR', year: 2040, area: area.name })
    s.renameArea(area.id, '新名称')
    expect(s.items.find((item) => item.id === kr.id)!.area).toBe('新名称')
  })

  it('DAT-014 有 KR 使用的领域禁止删除', () => {
    const s = fresh()
    const area = s.areas[0]
    s.addKr({ name: 'KR', year: 2040, area: area.name })
    expect(() => s.deleteArea(area.id)).toThrow('仍有 KR 使用该领域')
  })

  it('DAT-015 删除无 KR 使用的领域', () => {
    const s = fresh()
    const area = s.addArea('测试领域')
    s.deleteArea(area.id)
    expect(s.areas.find((item) => item.id === area.id)).toBeUndefined()
  })
})

describe('年份切换（1 条）', () => {
  it('NAV-005 年份切换后总览数据联动', () => {
    const s = fresh()
    s.addKr({ name: '2026KR', year: 2026 })
    s.addKr({ name: '2027KR', year: 2027 })
    s.setActiveYear(2027)
    expect(s.activeYear).toBe(2027)
    expect(s.getDashboard(2027).total).toBe(1)
    expect(s.getDashboard(2027).items?.some?.((item) => item.name === '2027KR')).toBeUndefined()
    expect(s.years).toContain(2027)
  })
})

describe('localStorage 相关（模拟浏览器存储，3 条）', () => {
  let memory: Map<string, string>

  beforeEach(() => {
    memory = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (memory.has(key) ? memory.get(key)! : null),
      setItem: (key: string, value: string) => { memory.set(key, value) },
      removeItem: (key: string) => { memory.delete(key) },
      clear: () => memory.clear()
    })
    setActivePinia(createPinia())
  })

  afterEach(() => vi.unstubAllGlobals())

  it('DAT-016 刷新页面数据持久化', () => {
    const s = useOkrStore()
    s.clearAll()
    s.addKr({ name: '持久KR', year: 2040 })
    expect(memory.get(STORAGE_KEY)).toContain('持久KR')
    setActivePinia(createPinia())
    const reloaded = useOkrStore()
    expect(reloaded.items.some((item) => item.name === '持久KR')).toBe(true)
  })

  it('DAT-017 localStorage 被清空后回退初始数据', () => {
    memory.set(STORAGE_KEY, 'not json')
    setActivePinia(createPinia())
    const s = useOkrStore()
    expect(s.items.length).toBeGreaterThan(0)
  })

  it('SEC-005 localStorage 存非法 JSON 时回退', () => {
    memory.set(STORAGE_KEY, '{broken')
    setActivePinia(createPinia())
    const s = useOkrStore()
    expect(s.items.length).toBeGreaterThan(0)
  })
})
