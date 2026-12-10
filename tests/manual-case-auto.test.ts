// 人工功能测试用例 · 自动化验证脚本
// 逐条对应 docs/test/manual-functional-test-cases.csv 中 101 条 🤖【可自动】用例。
// 每条 it 的标题前缀即用例 ID；断言只覆盖「逻辑内核」（store/utils 可判定部分），
// 视觉呈现（标红、进度环、卡片布局）与浏览器输入框行为仍须人工验收。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { STORAGE_KEY, useOkrStore } from '@/stores/okr'
import { defaultCycleRule, isValidCycleRule, matchesCycleToday } from '@/utils/cycle'
import { isOverdue, todayISO, toISODate, isLastTwoDaysOfMonth } from '@/utils/date'
import { validateName, isProjectCode, isAreaLetter } from '@/utils/validation'
import seedJson from '@/data/seed.json'

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}
function emptyStore() {
  const s = useOkrStore()
  s.importSnapshot({ dataVersion: 1, defaultYear: 2026, years: [2026], areas: [], goals: [], projects: [], keyResults: [], tasks: [] })
  return s
}
function base(s = emptyStore()) {
  const area = s.addArea({ name: '育儿', letter: 'E', icon: '', color: '' })
  const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
  return { s, area, goal }
}
const TODAY = todayISO()

beforeEach(() => setActivePinia(createPinia()))

describe('领域管理 AREA', () => {
  it('AREA-001 新增领域正常创建并持久化', () => {
    const s = emptyStore()
    const a = s.addArea({ name: '学习', letter: 'S', icon: 'mdi-book', color: '#123456' })
    expect(s.areas).toHaveLength(1)
    expect(a.id).toBeTruthy()
    expect(a.name).toBe('学习')
    expect(s.areas[0].letter).toBe('S')
  })
  it('AREA-002 领域名称为空提示不能为空', () => {
    const s = emptyStore()
    expect(() => s.addArea({ name: '', letter: 'S', icon: '', color: '' })).toThrow('领域名称不能为空')
    expect(s.areas).toHaveLength(0)
  })
  it('AREA-003 领域名称去除首尾空白后重复被拒绝', () => {
    const s = emptyStore()
    s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    expect(() => s.addArea({ name: '  事业  ', letter: 'S', icon: '', color: '' })).toThrow('领域名称已存在')
    expect(s.areas).toHaveLength(1)
  })
  it('AREA-004 领域代号非单个大写字母被拒绝', () => {
    const s = emptyStore()
    for (const letter of ['a', '1', 'AB']) {
      expect(() => s.addArea({ name: `学习${letter}`, letter, icon: '', color: '' })).toThrow('请选择 A–Z 的编号代号')
    }
    expect(s.areas).toHaveLength(0)
  })
  it('AREA-005 领域代号重复被拒绝', () => {
    const s = emptyStore()
    s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    expect(() => s.addArea({ name: '学习', letter: 'W', icon: '', color: '' })).toThrow('编号代号已存在')
    expect(s.areas).toHaveLength(1)
  })
  it('AREA-008 修改代号级联重算目标与关键结果编号', () => {
    const { s, area, goal } = base()
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    expect([goal.code, kr.code]).toEqual(['O-E1', 'O-E1-KR1'])
    s.updateArea(area.id, { letter: 'D' })
    expect(s.findGoal(goal.id)!.code).toBe('O-D1')
    expect(s.findKeyResult(kr.id)!.code).toBe('O-D1-KR1')
  })
  it('AREA-009 代号改为已占用字母被拒绝', () => {
    const s = emptyStore()
    const w = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    s.addArea({ name: '健康', letter: 'H', icon: '', color: '' })
    expect(() => s.updateArea(w.id, { letter: 'H' })).toThrow('编号代号已存在')
  })
  it('AREA-010 仅重命名领域不影响下属编号', () => {
    const { s, area, goal } = base()
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    s.updateArea(area.id, { name: '教育' })
    expect(s.findGoal(goal.id)!.code).toBe('O-E1')
    expect(s.findKeyResult(kr.id)!.code).toBe('O-E1-KR1')
    expect(s.findArea(area.id)!.name).toBe('教育')
  })
  it('AREA-011 重命名提交空名称保持原名称', () => {
    const { s, area } = base()
    s.updateArea(area.id, { name: '' })
    expect(s.findArea(area.id)!.name).toBe('育儿')
  })
  it('AREA-012 被目标引用的领域禁止删除', () => {
    const { s, area } = base()
    expect(() => s.deleteArea(area.id)).toThrow('仍有目标使用该领域')
    expect(s.findArea(area.id)).toBeTruthy()
  })
  it('AREA-013 无引用领域删除后代号释放可复用', () => {
    const s = emptyStore()
    const a = s.addArea({ name: '学习', letter: 'S', icon: '', color: '' })
    s.deleteArea(a.id)
    const a2 = s.addArea({ name: '学习2', letter: 'S', icon: '', color: '' })
    expect(a2.letter).toBe('S')
  })
})

describe('目标管理 GOAL', () => {
  it('GOAL-001 在领域展开区新增目标编号自动生成', () => {
    const s = emptyStore()
    const area = s.addArea({ name: '育儿', letter: 'E', icon: '', color: '' })
    const g = s.addGoal({ name: '提升技能', areaId: area.id, year: 2026 })
    expect(g.code).toBe('O-E1')
    expect(s.years).toContain(2026)
  })
  it('GOAL-002 目标序号按年份与领域范围递增跨年独立', () => {
    const { s, area } = base()
    expect(s.addGoal({ name: 'B', areaId: area.id, year: 2026 }).code).toBe('O-E2')
    expect(s.addGoal({ name: 'C', areaId: area.id, year: 2026 }).code).toBe('O-E3')
    expect(s.addGoal({ name: 'D', areaId: area.id, year: 2027 }).code).toBe('O-E1')
  })
  it('GOAL-003 删除目标后新增复用空出的序号', () => {
    const { s, area, goal } = base()
    const g2 = s.addGoal({ name: 'B', areaId: area.id, year: 2026 })
    s.deleteGoal(g2.id)
    expect(s.addGoal({ name: 'C', areaId: area.id, year: 2026 }).code).toBe('O-E2')
    expect(goal.code).toBe('O-E1')
  })
  it('GOAL-004 目标名称为空标红提示请填写名称', () => {
    const { s, area } = base()
    expect(() => s.addGoal({ name: '', areaId: area.id, year: 2026 })).toThrow('请填写名称')
    expect(s.goals).toHaveLength(1)
  })
  it('GOAL-005 目标名称含换行零宽字符提示请规范填写', () => {
    const { s, area } = base()
    expect(validateName('目标\nA')).toBe('请规范填写')
    expect(validateName('目标\u200BA')).toBe('请规范填写')
    expect(() => s.addGoal({ name: '目标\nA', areaId: area.id, year: 2026 })).toThrow('请规范填写')
  })
  it('GOAL-006 目标名称超25汉字提示不能超过25个字', () => {
    const { s, area } = base()
    const name = '汉字'.repeat(13) // 26 汉字，宽度 52 > 50
    expect(validateName(name)).toBe('名称不能超过25个字')
    expect(() => s.addGoal({ name, areaId: area.id, year: 2026 })).toThrow('名称不能超过25个字')
  })
  it('GOAL-007 重命名目标编号不变仅更新名称', () => {
    const { s, goal } = base()
    s.updateGoal(goal.id, { name: '新目标' })
    expect(s.findGoal(goal.id)!.code).toBe('O-E1')
    expect(s.findGoal(goal.id)!.name).toBe('新目标')
  })
  it('GOAL-008 目标改换所属领域后编号与KR编号重算', () => {
    const { s, goal } = base()
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    const w = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    s.updateGoal(goal.id, { areaId: w.id })
    expect(s.findGoal(goal.id)!.code).toBe('O-W1')
    expect(s.findKeyResult(kr.id)!.code).toBe('O-W1-KR1')
  })
  it('GOAL-009 删除目标级联删除KR与复盘并解除任务关联', () => {
    const { s, goal } = base()
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    const task = s.addTask({ title: '任务', krId: kr.id })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 11, goal: '', result: 'x', analysis: '', progress: 30 })
    s.deleteGoal(goal.id)
    expect(s.findKeyResult(kr.id)).toBeUndefined()
    expect(s.findTask(task.id)!.krId).toBe('')
    expect(s.findTask(task.id)).toBeTruthy()
    expect(s.listReviews(kr.id, 2026)).toHaveLength(0)
  })
})

describe('关键结果 KR', () => {
  it('KR-001 新增关键结果编号与默认字段正确', () => {
    const { s, goal } = base()
    s.addKeyResult({ name: 'KR1', goalId: goal.id, year: 2026 })
    s.addKeyResult({ name: 'KR2', goalId: goal.id, year: 2026 })
    const kr = s.addKeyResult({ name: '完成三季度复盘', goalId: goal.id, year: 2026 })
    expect(kr.code).toBe('O-E1-KR3')
    expect(kr.status).toBe('未开始')
    expect(kr.progress).toBe(0)
    expect('areaId' in kr).toBe(false)
  })
  it('KR-002 目标下无KR时新增编号为KR1', () => {
    const { s, goal } = base()
    expect(s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 }).code).toBe('O-E1-KR1')
  })
  it('KR-004 新增KR必填项为空时对应项标红', () => {
    const { s } = base()
    expect(() => s.addKeyResult({ name: '', goalId: '', year: 2026 })).toThrow()
    expect(s.keyResults).toHaveLength(0)
  })
  it('KR-006 KR名称含不合法内容提示请规范填写', () => {
    const { s, goal } = base()
    expect(validateName('   ')).toBe('请填写名称')
    expect(validateName('KR\nA')).toBe('请规范填写')
    expect(validateName('KR\u200BA')).toBe('请规范填写')
    expect(() => s.addKeyResult({ name: 'KR\nA', goalId: goal.id, year: 2026 })).toThrow('请规范填写')
  })
  it('KR-007 KR名称超长提示不能超过25个字', () => {
    const { s, goal } = base()
    const name = '汉字'.repeat(13)
    expect(() => s.addKeyResult({ name, goalId: goal.id, year: 2026 })).toThrow('名称不能超过25个字')
  })
  it('KR-008 编辑KR仅更新指定字段进度不变', () => {
    const { s, goal } = base()
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 12, goal: '', result: 'x', analysis: '', progress: 60 })
    s.updateKeyResult(kr.id, { name: '改名', status: '进行中' })
    const updated = s.findKeyResult(kr.id)!
    expect([updated.name, updated.status, updated.progress]).toEqual(['改名', '进行中', 60])
  })
  it('KR-009 编辑KR改选目标后编号自动重算', () => {
    const { s, goal } = base()
    const g2 = s.addGoal({ name: '目标2', areaId: s.areas[0].id, year: 2026 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    s.updateKeyResult(kr.id, { goalId: g2.id })
    expect(s.findKeyResult(kr.id)!.code).toBe('O-E2-KR1')
  })
  it('KR-010 删除KR解除任务关联并移除复盘', () => {
    const { s, goal } = base()
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    const task = s.addTask({ title: '任务', krId: kr.id })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 11, goal: '', result: 'x', analysis: '', progress: 30 })
    s.deleteKeyResult(kr.id)
    expect(s.findKeyResult(kr.id)).toBeUndefined()
    expect(s.findTask(task.id)!.krId).toBe('')
    expect(s.listReviews(kr.id, 2026)).toHaveLength(0)
  })
})

describe('项目管理 PROJ', () => {
  it('PROJ-001 新增项目名称代号均合法时创建成功', () => {
    const s = emptyStore()
    const p = s.addProject({ name: '任务看板', code: 'ABC' })
    expect(s.projects).toHaveLength(1)
    expect(p.id).toBeTruthy()
    expect([p.name, p.code]).toEqual(['任务看板', 'ABC'])
  })
  it('PROJ-002 项目名称为空或重复被拒绝', () => {
    const s = emptyStore()
    expect(() => s.addProject({ name: '', code: 'ABC' })).toThrow('请填写名称')
    s.addProject({ name: '任务看板', code: 'ABC' })
    expect(() => s.addProject({ name: '  任务看板  ', code: 'DEV' })).toThrow('项目名称已存在')
    expect(s.projects).toHaveLength(1)
  })
  it('PROJ-003 项目代号格式非法被拒绝', () => {
    const s = emptyStore()
    for (const [i, code] of ['ab', 'A1', 'A-B', 'ABCD'].entries()) {
      expect(isProjectCode(code)).toBe(false)
      expect(() => s.addProject({ name: `项目${i}`, code })).toThrow('项目代号需为 2–3 位大写字母')
    }
    expect(s.projects).toHaveLength(0)
  })
  it('PROJ-004 项目代号重复被拒绝', () => {
    const s = emptyStore()
    s.addProject({ name: '项目A', code: 'ABC' })
    expect(() => s.addProject({ name: '项目B', code: 'ABC' })).toThrow('项目代号已存在')
    expect(s.projects).toHaveLength(1)
  })
  it('PROJ-005 修改项目名称仅改自身不影响关联任务', () => {
    const s = emptyStore()
    const p = s.addProject({ name: '任务看板', code: 'ABC' })
    const t = s.addTask({ title: '任务', projectId: p.id })
    s.updateProject(p.id, { name: '需求看板' })
    expect(s.findProject(p.id)!.name).toBe('需求看板')
    expect(s.findTask(t.id)!.projectId).toBe(p.id)
  })
  it('PROJ-006 修改项目代号任务编号换前缀保序号', () => {
    const s = emptyStore()
    const p = s.addProject({ name: '项目', code: 'ABC' })
    const t1 = s.addTask({ title: 'A', projectId: p.id })
    const t2 = s.addTask({ title: 'B', projectId: p.id })
    expect([t1.code, t2.code]).toEqual(['ABC-001', 'ABC-002'])
    s.updateProject(p.id, { code: 'DEV' })
    expect([s.findTask(t1.id)!.code, s.findTask(t2.id)!.code]).toEqual(['DEV-001', 'DEV-002'])
  })
  it('PROJ-007 有任务关联的项目禁止删除', () => {
    const s = emptyStore()
    const p = s.addProject({ name: '项目', code: 'ABC' })
    s.addTask({ title: '任务', projectId: p.id })
    expect(() => s.deleteProject(p.id)).toThrow('仍有任务关联该项目')
    expect(s.findProject(p.id)).toBeTruthy()
  })
  it('PROJ-008 无任务关联的项目可删除', () => {
    const s = emptyStore()
    const p = s.addProject({ name: '项目', code: 'ABC' })
    s.deleteProject(p.id)
    expect(s.findProject(p.id)).toBeUndefined()
  })
  it('PROJ-011 任务改换项目后编号取新前缀最大序号加一', () => {
    const s = emptyStore()
    const abc = s.addProject({ name: 'A', code: 'ABC' })
    const dev = s.addProject({ name: 'D', code: 'DEV' })
    const t1 = s.addTask({ title: 'A', projectId: abc.id })
    s.addTask({ title: 'D1', projectId: dev.id })
    s.addTask({ title: 'D2', projectId: dev.id })
    s.addTask({ title: 'D3', projectId: dev.id })
    s.addTask({ title: 'D4', projectId: dev.id })
    s.addTask({ title: 'D5', projectId: dev.id })
    expect(s.findTask(t1.id)!.code).toBe('ABC-001')
    s.updateTask(t1.id, { projectId: dev.id })
    expect(s.findTask(t1.id)!.code).toBe('DEV-006')
  })
})

describe('任务管理 TASK', () => {
  it('TASK-001 新增无项目专项任务默认字段正确', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '整理周报' })
    expect(t.projectId).toBe('')
    expect(t.code).toBe('T-001')
    expect(t.status).toBe('未开始')
    expect(t.priority).toBe('🌟🌟🌟')
    expect(t.doneDate).toBe('')
    expect(t.dueDate).toBe('')
    expect(t.cycleRule).toBeNull()
  })
  it('TASK-002 新增有项目专项任务编号带项目代号', () => {
    const s = emptyStore()
    const p = s.addProject({ name: '项目', code: 'ABC' })
    const t = s.addTask({ title: '整理周报', projectId: p.id })
    expect(t.projectId).toBe(p.id)
    expect(t.code).toBe('ABC-001')
  })
  it('TASK-003 任务标题为空提示请填写任务名称', () => {
    const s = emptyStore()
    expect(() => s.addTask({ title: '' })).toThrow('请填写任务名称')
    expect(s.tasks).toHaveLength(0)
  })
  it('TASK-004 新增即完成的任务自动记录当天完成日', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '补录任务', status: '已完成' })
    expect(t.doneDate).toBe(TODAY)
  })
  it('TASK-005 新增循环任务默认规则每天且隐藏清单', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '喝水', type: '循环任务' })
    expect(t.cycleRule).toEqual(defaultCycleRule())
    expect(t.checklist).toHaveLength(0)
    expect(t.startDate).toBe(TODAY)
    expect(t.dueDate).toBe('')
  })
  it('TASK-007 循环任务多选频率未选时标红不保存', () => {
    const s = emptyStore()
    const bad = { ...defaultCycleRule(), freq: 'weekdays' as const, weekdays: [] }
    expect(isValidCycleRule(bad)).toBe(false)
    expect(() => s.importSnapshot({ dataVersion: 1, defaultYear: 2026, years: [2026], areas: [], goals: [], projects: [], keyResults: [], tasks: [{ id: 't1', code: 'T-001', title: 'x', type: '循环任务', status: '未开始', progress: 0, priority: '🌟🌟🌟', doneDate: '', dueDate: '', startDate: TODAY, note: '', checklist: [], cycleRule: bad, krId: '', projectId: '' }] })).toThrow('文件内容不是有效的备份')
    expect(s.tasks).toHaveLength(0)
  })
  it('TASK-008 每月固定日选最后一天在月末命中', () => {
    const rule = { ...defaultCycleRule(), freq: 'monthly' as const, days: [0] }
    expect(matchesCycleToday(rule, '2026-02-28')).toBe(true) // 平年 2 月最后一天
    expect(matchesCycleToday(rule, '2024-02-29')).toBe(true) // 闰年 2 月最后一天
    expect(matchesCycleToday(rule, '2026-02-27')).toBe(false) // 非最后一天
    expect(matchesCycleToday(rule, '2026-12-31')).toBe(true)
  })
  it('TASK-009 每月固定日只选31号在小月不命中', () => {
    const rule = { ...defaultCycleRule(), freq: 'monthly' as const, days: [31] }
    expect(matchesCycleToday(rule, '2026-02-28')).toBe(false)
    expect(matchesCycleToday(rule, '2026-04-30')).toBe(false)
    expect(matchesCycleToday(rule, '2026-01-31')).toBe(true) // 大月命中
  })
  it('TASK-010 编辑任务改项目后编号取新前缀最大序号', () => {
    const s = emptyStore()
    const abc = s.addProject({ name: 'A', code: 'ABC' })
    const dev = s.addProject({ name: 'D', code: 'DEV' })
    const t = s.addTask({ title: 'A', projectId: abc.id })
    for (let i = 0; i < 5; i++) s.addTask({ title: `D${i}`, projectId: dev.id })
    s.updateTask(t.id, { projectId: dev.id })
    expect(s.findTask(t.id)!.code).toBe('DEV-006')
  })
  it('TASK-011 任务状态改为已完成记录完成日改回非完成清空', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '任务' })
    s.updateTask(t.id, { status: '已完成' })
    expect(s.findTask(t.id)!.doneDate).toBe(TODAY)
    s.updateTask(t.id, { title: '仅改名' })
    expect(s.findTask(t.id)!.doneDate).toBe(TODAY)
    s.updateTask(t.id, { status: '进行中' })
    expect(s.findTask(t.id)!.doneDate).toBe('')
  })
  it('TASK-012 任务类型切换清理非本类型专属字段', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '任务', checklist: [{ text: 'a', done: true }, { text: 'b', done: false }] })
    s.updateTask(t.id, { type: '循环任务' })
    expect(s.findTask(t.id)!.checklist).toHaveLength(0)
    expect(s.findTask(t.id)!.progress).toBe(0)
    s.updateTask(t.id, { type: '专项任务' })
    expect(s.findTask(t.id)!.cycleRule).toBeNull()
    expect(s.findTask(t.id)!.lastCompletedAt).toBe('')
  })
  it('TASK-013 循环任务标记完成刷新为未开始并记录完成日', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '喝水', type: '循环任务' })
    s.setTaskStatus(t.id, '已完成')
    const u = s.findTask(t.id)!
    expect(u.status).toBe('未开始')
    expect(u.lastCompletedAt).toBe(TODAY)
    expect(u.dueDate).toBe('')
  })
  it('TASK-014 专项任务标记完成状态生效并记录完成日', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '任务' })
    s.setTaskStatus(t.id, '已完成')
    expect(s.findTask(t.id)!.status).toBe('已完成')
    expect(s.findTask(t.id)!.doneDate).toBe(TODAY)
  })
  it('TASK-015 含清单专项任务进度按勾选比例推导', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '任务', checklist: Array.from({ length: 5 }, (_, i) => ({ text: `项${i}`, done: false })) })
    for (let i = 0; i < 3; i++) s.toggleChecklistItem(t.id, i, true)
    expect(s.findTask(t.id)!.progress).toBe(60)
    const card = s.getBoard().tasks.find((x) => x.id === t.id)!
    expect([card.checklistDone, card.checklistTotal, card.displayProgress]).toEqual([3, 5, 60])
  })
  it('TASK-017 无清单专项任务可手动调整进度', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '任务' })
    s.updateTask(t.id, { progress: 40 })
    expect(s.findTask(t.id)!.progress).toBe(40)
  })
  it('TASK-018 循环任务不显示进度且数据不维护进度', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '喝水', type: '循环任务', progress: 80 })
    expect(s.findTask(t.id)!.progress).toBe(0)
    s.updateTask(t.id, { progress: 50 })
    expect(s.findTask(t.id)!.progress).toBe(0)
    const card = s.getBoard().tasks.find((x) => x.id === t.id)
    // 循环任务未关联 KR 不进看板；单独用 contextOf 等价的 getFocusTasks 验证 displayProgress
    const focus = s.getFocusTasks(TODAY).find((x) => x.id === t.id)!
    expect(focus.displayProgress).toBe(0)
    expect(card).toBeUndefined()
  })
  it('TASK-020 切换清单项完成状态更新done并同步进度', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '任务', checklist: [{ text: 'a', done: false }, { text: 'b', done: false }, { text: 'c', done: false }] })
    s.toggleChecklistItem(t.id, 1, true)
    expect(s.findTask(t.id)!.checklist[1].done).toBe(true)
    expect(s.findTask(t.id)!.progress).toBe(33)
    s.toggleChecklistItem(t.id, 1, false)
    expect(s.findTask(t.id)!.progress).toBe(0)
    s.toggleChecklistItem(t.id, 99, true) // 不存在的索引忽略
    expect(s.findTask(t.id)!.progress).toBe(0)
  })
})

describe('循环规则 CYC', () => {
  it('CYC-001 默认规则各字段取值正确', () => {
    expect(defaultCycleRule()).toEqual({ freq: 'daily', weekdays: [], days: [1], interval: 1, time: '' })
  })
  it('CYC-002 非法周期规则结构被校验拒绝', () => {
    const base = defaultCycleRule()
    expect(isValidCycleRule({ ...base, freq: 'bad' })).toBe(false)
    expect(isValidCycleRule({ ...base, interval: 0 })).toBe(false)
    expect(isValidCycleRule({ ...base, interval: 1001 })).toBe(false)
    expect(isValidCycleRule({ ...base, weekdays: [8] })).toBe(false)
    expect(isValidCycleRule({ ...base, days: [32] })).toBe(false)
    expect(isValidCycleRule({ ...base, freq: 'weekdays', weekdays: [] })).toBe(false)
    expect(isValidCycleRule({ ...base, freq: 'monthly', days: [] })).toBe(false)
    expect(isValidCycleRule(base)).toBe(true)
  })
  it('CYC-003 每日频率任何一天均到期', () => {
    const rule = defaultCycleRule()
    expect(matchesCycleToday(rule, '2026-01-01')).toBe(true)
    expect(matchesCycleToday(rule, '2026-06-15')).toBe(true)
    expect(matchesCycleToday(rule, '2026-12-31')).toBe(true)
  })
  it('CYC-004 每周按自然周未完成每日提醒完成后下周才出现', () => {
    const rule = { ...defaultCycleRule(), freq: 'weekly' as const }
    // 2026-12-21 是周一
    expect(matchesCycleToday(rule, '2026-12-21')).toBe(true)
    expect(matchesCycleToday(rule, '2026-12-23')).toBe(true)
    expect(matchesCycleToday(rule, '2026-12-23', '2026-12-21')).toBe(false) // 本周一已完成
    expect(matchesCycleToday(rule, '2026-12-28', '2026-12-21')).toBe(true) // 下周一重新命中
  })
  it('CYC-005 每周固定日按选中星期命中', () => {
    const rule = { ...defaultCycleRule(), freq: 'weekdays' as const, weekdays: [1, 3] } // 周一=1 周三=3
    expect(matchesCycleToday(rule, '2026-12-21')).toBe(true) // 周一
    expect(matchesCycleToday(rule, '2026-12-22')).toBe(false) // 周二
    expect(matchesCycleToday(rule, '2026-12-23')).toBe(true) // 周三
  })
  it('CYC-006 每月固定日按选中日期命中', () => {
    const rule = { ...defaultCycleRule(), freq: 'monthly' as const, days: [15] }
    expect(matchesCycleToday(rule, '2026-12-15')).toBe(true)
    expect(matchesCycleToday(rule, '2026-12-16')).toBe(false)
  })
  it('CYC-007 每几天按起算日间隔命中且起算日不因完成改变', () => {
    const rule = { ...defaultCycleRule(), freq: 'every_n_days' as const, interval: 3 }
    const start = '2026-12-01'
    expect(matchesCycleToday(rule, start, '', start)).toBe(true)
    expect(matchesCycleToday(rule, '2026-12-02', '', start)).toBe(false)
    expect(matchesCycleToday(rule, '2026-12-04', '', start)).toBe(true)
    expect(matchesCycleToday(rule, '2026-12-07', '', start)).toBe(true)
    // 完成不改变起算日基准：即使有 lastCompletedAt，仍按 startDate 间隔
    expect(matchesCycleToday(rule, '2026-12-04', '2026-12-01', start)).toBe(true)
  })
  it('CYC-008 完成当天不再出现在今日聚焦', () => {
    const rule = defaultCycleRule()
    expect(matchesCycleToday(rule, '2026-12-22', '2026-12-22')).toBe(false)
    expect(matchesCycleToday(rule, '2026-12-23', '2026-12-22')).toBe(true)
  })
  it('CYC-009 起算日之前的日期不命中', () => {
    const rule = defaultCycleRule()
    expect(matchesCycleToday(rule, '2026-11-30', '', '2026-12-01')).toBe(false)
    expect(matchesCycleToday(rule, '2026-12-01', '', '2026-12-01')).toBe(true)
  })
  it('CYC-010 起算日超过1000天间隔仍按间隔推算', () => {
    const rule = { ...defaultCycleRule(), freq: 'every_n_days' as const, interval: 1000 }
    expect(isValidCycleRule(rule)).toBe(true)
    expect(matchesCycleToday(rule, '2029-08-27', '', '2026-12-01')).toBe(true) // +1000 天
    expect(matchesCycleToday(rule, '2029-08-26', '', '2026-12-01')).toBe(false) // +999 天
  })
})

describe('任务看板 BOARD', () => {
  function boardSetup() {
    const s = emptyStore()
    const area = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = s.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: 'KR名', goalId: goal.id, year: 2026 })
    return { s, area, goal, kr }
  }
  it('BOARD-001 关联关键结果任务的上下文从id推导', () => {
    const { s, area, goal, kr } = boardSetup()
    const t = s.addTask({ title: '任务', krId: kr.id })
    const card = s.getBoard(2026).tasks.find((x) => x.id === t.id)!
    expect([card.area, card.krName, card.krCode, card.goalId]).toEqual(['事业', 'KR名', kr.code, goal.id])
    expect(card.areaId).toBe(area.id)
  })
  it('BOARD-002 未关联关键结果任务显示未关联', () => {
    const s = emptyStore()
    const t = s.addTask({ title: '任务' })
    const card = s.getBoard(2026).tasks.find((x) => x.id === t.id)!
    expect([card.area, card.krName, card.krCode, card.goalId]).toEqual(['未关联', '', '', ''])
  })
  it('BOARD-003 跨年份关键结果的任务不出现在当前年看板', () => {
    const s = emptyStore()
    const area = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const g25 = s.addGoal({ name: '25', areaId: area.id, year: 2025 })
    const kr = s.addKeyResult({ name: 'KR25', goalId: g25.id, year: 2025 })
    const t = s.addTask({ title: '任务', krId: kr.id })
    expect(s.getBoard(2026).tasks.some((x) => x.id === t.id)).toBe(false)
    expect(s.getBoard(2025).tasks.some((x) => x.id === t.id)).toBe(true)
  })
  it('BOARD-004 统计条含六项且基于筛选后结果计算', () => {
    const s = emptyStore()
    s.addTask({ title: '待开始' })
    s.addTask({ title: '进行中', status: '进行中' })
    s.addTask({ title: '已完成', status: '已完成' })
    s.addTask({ title: '已取消', status: '已取消' })
    s.addTask({ title: '逾期', dueDate: addDays(TODAY, -1) })
    const st = s.getBoard(2026).stats
    expect(Object.keys(st).sort()).toEqual(['cancelled', 'done', 'doing', 'overdue', 'todo', 'total'].sort())
    expect([st.total, st.todo, st.doing, st.done, st.cancelled, st.overdue]).toEqual([5, 2, 1, 1, 1, 1]) // 逾期任务状态未开始，计入 todo
  })
  it('BOARD-005 逾期判定排除完成取消与无到期任务', () => {
    const past = addDays(TODAY, -1)
    expect(isOverdue(past, '未开始')).toBe(true)
    expect(isOverdue(past, '已完成')).toBe(false)
    expect(isOverdue(past, '已取消')).toBe(false)
    expect(isOverdue('', '未开始')).toBe(false)
    expect(isOverdue(addDays(TODAY, 1), '未开始')).toBe(false)
  })
  it('BOARD-008 按关键结果查询返回带上下文任务且KR不存在返回空', () => {
    const { s, kr } = boardSetup()
    const t = s.addTask({ title: '任务', krId: kr.id })
    const list = s.getKrTasks(kr.id)
    expect(list).toHaveLength(1)
    expect(list[0].id).toBe(t.id)
    expect(list[0].krCode).toBe(kr.code)
    expect(s.getKrTasks('不存在的KR')).toEqual([])
  })
})

describe('今日聚焦 FOC', () => {
  it('FOC-001 仅显示未开始进行中且已到期或今日到期的任务', () => {
    const s = emptyStore()
    const a = s.addTask({ title: 'A', dueDate: addDays(TODAY, -1) })
    const b = s.addTask({ title: 'B', dueDate: TODAY })
    const c = s.addTask({ title: 'C', dueDate: addDays(TODAY, 1) })
    const d = s.addTask({ title: 'D', dueDate: TODAY, status: '已完成' })
    const ids = s.getFocusTasks(TODAY).map((x) => x.id)
    expect(ids).toEqual([a.id, b.id])
    expect(ids).not.toContain(c.id)
    expect(ids).not.toContain(d.id)
  })
  it('FOC-002 循环任务按周期规则匹配今日才显示', () => {
    const s = emptyStore()
    const daily = s.addTask({ title: '每天', type: '循环任务', cycleRule: defaultCycleRule(), startDate: '2026-01-01' })
    const monthly = s.addTask({ title: '每月15', type: '循环任务', cycleRule: { ...defaultCycleRule(), freq: 'monthly', days: [15] }, startDate: '2026-01-01' })
    const ids = s.getFocusTasks('2026-12-15').map((x) => x.id)
    expect(ids).toContain(daily.id)
    expect(ids).toContain(monthly.id)
    const ids2 = s.getFocusTasks('2026-12-16').map((x) => x.id)
    expect(ids2).toContain(daily.id)
    expect(ids2).not.toContain(monthly.id)
  })
  it('FOC-003 已完成与已取消任务不进入今日聚焦', () => {
    const s = emptyStore()
    const done = s.addTask({ title: '完成', dueDate: TODAY, status: '已完成' })
    const cancelled = s.addTask({ title: '取消', dueDate: TODAY, status: '已取消' })
    const ids = s.getFocusTasks(TODAY).map((x) => x.id)
    expect(ids).not.toContain(done.id)
    expect(ids).not.toContain(cancelled.id)
  })
  it('FOC-004 无到期日任务排在专项任务组最后', () => {
    const s = emptyStore()
    const today = s.addTask({ title: '今天', dueDate: TODAY })
    const yesterday = s.addTask({ title: '昨天', dueDate: addDays(TODAY, -1) })
    // spec：无到期日的专项任务不进聚焦；只有循环任务无到期日，且统一排在专项任务之后
    const noDue = s.addTask({ title: '无到期专项', dueDate: '' })
    const cycle = s.addTask({ title: '循环', type: '循环任务', cycleRule: defaultCycleRule() })
    const ids = s.getFocusTasks(TODAY).map((x) => x.id)
    expect(ids.indexOf(yesterday.id)).toBeLessThan(ids.indexOf(today.id))
    expect(ids).not.toContain(noDue.id) // 无到期专项任务不进聚焦
    expect(ids.indexOf(cycle.id)).toBeGreaterThan(ids.indexOf(today.id)) // 循环任务排最后
  })
})

describe('月度复盘 REV', () => {
  function krSetup() {
    const { s, goal } = base()
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    return { s, kr }
  }
  const review = (year: number, month: number, result: string, progress: number) => ({
    keyResultId: '', year, month, goal: 'g', result, analysis: '', progress
  })
  it('REV-001 按年月唯一定位重复保存为更新', () => {
    const { s, kr } = krSetup()
    s.saveReview({ ...review(2026, 11, '第一次', 30), keyResultId: kr.id })
    s.saveReview({ ...review(2026, 11, '第二次', 50), keyResultId: kr.id })
    const list = s.listReviews(kr.id, 2026)
    expect(list).toHaveLength(1)
    expect(list[0].result).toBe('第二次')
  })
  it('REV-002 保存复盘年份加入years并持久化', () => {
    const { s, kr } = krSetup()
    expect(s.years).not.toContain(2028)
    s.saveReview({ ...review(2028, 3, 'x', 20), keyResultId: kr.id })
    expect(s.years).toContain(2028)
  })
  it('REV-003 当前月复盘结果非空标记已复盘', () => {
    const { s, kr } = krSetup()
    const month = new Date().getMonth() + 1
    const year = new Date().getFullYear()
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(false)
    s.saveReview({ ...review(year, month, '完成', 40), keyResultId: kr.id })
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(true)
  })
  it('REV-004 当前月复盘结果清空重置复盘标记', () => {
    const { s, kr } = krSetup()
    const month = new Date().getMonth() + 1
    const year = new Date().getFullYear()
    s.saveReview({ ...review(year, month, '完成', 40), keyResultId: kr.id })
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(true)
    s.saveReview({ ...review(year, month, '', 40), keyResultId: kr.id })
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(false)
  })
  it('REV-005 保存其他月份复盘不改变当前月复盘标记', () => {
    const { s, kr } = krSetup()
    const month = new Date().getMonth() + 1
    const year = new Date().getFullYear()
    s.saveReview({ ...review(year, month, '完成', 40), keyResultId: kr.id })
    const other = month === 12 ? 11 : month + 1
    s.saveReview({ ...review(year, other, '其他月', 70), keyResultId: kr.id })
    expect(s.findKeyResult(kr.id)!.monthlyReview).toBe(true)
  })
  it('REV-006 新月份无复盘时复盘标记重置为false', () => {
    const s = emptyStore()
    const area = s.addArea({ name: 'E', letter: 'E', icon: '', color: '' })
    const goal = s.addGoal({ name: 'G', areaId: area.id, year: 2026 })
    const now = new Date()
    const prevMonth = now.getMonth() === 0 ? 12 : now.getMonth()
    const prevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()
    // 构造快照：上月有非空复盘，当前月无复盘
    const kr = { id: 'kr1', code: 'O-E1-KR1', name: 'KR', goalId: goal.id, year: 2026, status: '未开始', progress: 40, monthlyReview: false, reviews: [{ id: 'r1', year: prevYear, month: prevMonth, goal: 'g', result: 'x', analysis: '', progress: 40 }] }
    s.importSnapshot({ dataVersion: 1, defaultYear: 2026, years: [2026], areas: s.areas, goals: s.goals, projects: [], keyResults: [kr], tasks: [] })
    // importSnapshot 会按当前自然月重算标记
    expect(s.findKeyResult('kr1')!.monthlyReview).toBe(false)
  })
  it('REV-007 复盘进度同时写入记录与KR且为唯一入口', () => {
    const { s, kr } = krSetup()
    s.saveReview({ ...review(2026, 12, 'x', 60), keyResultId: kr.id })
    expect(s.listReviews(kr.id, 2026)[0].progress).toBe(60)
    expect(s.findKeyResult(kr.id)!.progress).toBe(60)
    s.updateKeyResult(kr.id, { name: '改名' })
    expect(s.findKeyResult(kr.id)!.progress).toBe(60)
  })
  it('REV-008 复盘进度默认值优先级当月大于上月大于当前', () => {
    const { s, kr } = krSetup()
    s.saveReview({ ...review(2026, 11, 'x', 40), keyResultId: kr.id })
    expect(s.defaultReviewProgress(kr.id, 2026, 12)).toBe(40) // 无当月 → 取上月
    s.saveReview({ ...review(2026, 12, 'y', 55), keyResultId: kr.id })
    expect(s.defaultReviewProgress(kr.id, 2026, 12)).toBe(55) // 当月已有 → 取当月
    const kr2 = s.addKeyResult({ name: 'KR2', goalId: s.goals[0].id, year: 2026 })
    s.updateKeyResult(kr2.id, { status: '进行中' })
    expect(s.defaultReviewProgress(kr2.id, 2026, 5)).toBe(0) // 无上月无当月 → 取当前进度
  })
  it('REV-009 复盘列表按月份升序显示进度轨迹', () => {
    const { s, kr } = krSetup()
    s.saveReview({ ...review(2026, 12, 'x', 60), keyResultId: kr.id })
    s.saveReview({ ...review(2026, 11, 'y', 40), keyResultId: kr.id })
    const list = s.listReviews(kr.id, 2026)
    expect(list.map((r) => r.month)).toEqual([11, 12])
    expect(list.map((r) => r.progress)).toEqual([40, 60])
  })
  it('REV-010 已复盘计数只统计result非空记录', () => {
    const { s, kr } = krSetup()
    s.saveReview({ ...review(2026, 9, 'x', 10), keyResultId: kr.id })
    s.saveReview({ ...review(2026, 10, 'y', 20), keyResultId: kr.id })
    s.saveReview({ ...review(2026, 11, '', 30), keyResultId: kr.id })
    expect(s.reviewedCount(kr.id, 2026)).toBe(2)
  })
  it('REV-011 删除复盘后进度回滚且标记重算', () => {
    const { s, kr } = krSetup()
    s.saveReview({ ...review(2026, 11, 'x', 30), keyResultId: kr.id })
    s.saveReview({ ...review(2026, 12, 'y', 70), keyResultId: kr.id })
    const latest = s.listReviews(kr.id, 2026).find((r) => r.month === 12)!
    s.deleteReview(kr.id, latest.id)
    expect(s.findKeyResult(kr.id)!.progress).toBe(30)
    const only = s.listReviews(kr.id, 2026)[0]
    s.deleteReview(kr.id, only.id)
    expect(s.findKeyResult(kr.id)!.progress).toBe(0)
  })
})

describe('OKR一览 OKR', () => {
  function okrSetup() {
    const s = emptyStore()
    const w = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const e = s.addArea({ name: '育儿', letter: 'E', icon: '', color: '' })
    const gw = s.addGoal({ name: 'GW', areaId: w.id, year: 2026 })
    const ge = s.addGoal({ name: 'GE', areaId: e.id, year: 2026 })
    return { s, w, e, gw, ge }
  }
  it('OKR-001 年度关键结果总数已完成进行中统计', () => {
    const { s, gw, ge } = okrSetup()
    const k1 = s.addKeyResult({ name: 'A', goalId: gw.id, year: 2026 })
    s.addKeyResult({ name: 'B', goalId: ge.id, year: 2026 })
    s.addKeyResult({ name: 'C', goalId: ge.id, year: 2026 })
    s.updateKeyResult(k1.id, { status: '已完成' })
    s.updateKeyResult(s.keyResults.find((k) => k.name === 'B')!.id, { status: '进行中' })
    const d = s.getDashboard(2026)
    expect([d.total, d.done, d.active]).toEqual([3, 1, 1])
  })
  it('OKR-003 年度任务完成数统计排除其他年份KR任务', () => {
    const { s, gw } = okrSetup()
    const kr26 = s.addKeyResult({ name: 'KR26', goalId: gw.id, year: 2026 })
    const g25 = s.addGoal({ name: 'G25', areaId: gw.areaId, year: 2025 })
    const kr25 = s.addKeyResult({ name: 'KR25', goalId: g25.id, year: 2025 })
    for (let i = 0; i < 5; i++) s.addTask({ title: `T${i}`, krId: kr26.id, status: i < 2 ? '已完成' : '未开始' })
    s.addTask({ title: '跨年', krId: kr25.id, status: '已完成' })
    const d = s.getDashboard(2026)
    expect([d.taskDone, d.taskTotal]).toEqual([2, 5])
  })
  it('OKR-004 领域统计经目标areaId判定KR归属', () => {
    const { s, gw, e } = okrSetup()
    s.addKeyResult({ name: 'A', goalId: gw.id, year: 2026 })
    s.addKeyResult({ name: 'B', goalId: gw.id, year: 2026 })
    const stats = s.getDashboard(2026).areaStats
    const w = stats.find((x) => x.areaId === gw.areaId)!
    const E = stats.find((x) => x.areaId === e.id)!
    expect([w.total, E.total]).toEqual([2, 0])
  })
  it('OKR-005 关键结果按目标分组按编号排序', () => {
    const { s, gw, ge } = okrSetup()
    const groups = s.getDashboard(2026).goals.map((g) => g.goalCode)
    expect(groups).toEqual([]) // 无 KR 的目标不进分组
    s.addKeyResult({ name: 'A', goalId: gw.id, year: 2026 })
    s.addKeyResult({ name: 'B', goalId: ge.id, year: 2026 })
    expect(s.getDashboard(2026).goals.map((g) => g.goalCode)).toEqual(['O-E1', 'O-W1'])
  })
  it('OKR-006 关键结果关联任务统计总数与已完成数', () => {
    const { s, gw } = okrSetup()
    const kr = s.addKeyResult({ name: 'A', goalId: gw.id, year: 2026 })
    for (let i = 0; i < 5; i++) s.addTask({ title: `T${i}`, krId: kr.id, status: i < 3 ? '已完成' : '未开始' })
    expect(s.getDashboard(2026).krTaskStats[kr.id]).toEqual({ total: 5, done: 3 })
  })
  it('OKR-007 卡片显示复盘次数只计result非空', () => {
    const { s, gw } = okrSetup()
    const kr = s.addKeyResult({ name: 'A', goalId: gw.id, year: 2026 })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 9, goal: '', result: 'x', analysis: '', progress: 10 })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 10, goal: '', result: 'y', analysis: '', progress: 20 })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 11, goal: '', result: '', analysis: '', progress: 30 })
    expect(s.reviewedCount(kr.id, 2026)).toBe(2)
  })
  it('OKR-008 待复盘统计按monthlyReview为false计数', () => {
    const { s, gw } = okrSetup()
    for (let i = 0; i < 4; i++) s.addKeyResult({ name: `KR${i}`, goalId: gw.id, year: 2026 })
    expect(s.getDashboard(2026).reviewPending).toBe(4)
    const now = new Date()
    s.saveReview({ keyResultId: s.keyResults[0].id, year: now.getFullYear(), month: now.getMonth() + 1, goal: '', result: 'x', analysis: '', progress: 10 })
    expect(s.getDashboard(2026).reviewPending).toBe(3)
  })
})

describe('数据管理 DAT', () => {
  it('DAT-002 导入合法备份整体替换并重置活跃年份', () => {
    const s = emptyStore()
    const backup = {
      dataVersion: 1, defaultYear: 2029, years: [2029, 2030],
      areas: [{ id: 'a1', name: '新领域', letter: 'N', icon: '', color: '' }],
      goals: [{ id: 'g1', year: 2029, areaId: 'a1', code: 'O-N1', name: '新目标' }],
      projects: [], keyResults: [], tasks: []
    }
    s.importSnapshot(backup)
    expect(s.activeYear).toBe(2029)
    expect(s.areas[0].name).toBe('新领域')
    expect(s.goals).toHaveLength(1)
    expect(s.years).toEqual([2029, 2030])
  })
  it('DAT-003 导入非法文件提示失败且数据不变', () => {
    const s = emptyStore()
    const a = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    expect(() => s.importSnapshot({ bad: true })).toThrow('文件内容不是有效的备份')
    expect(() => s.importSnapshot('{broken')).toThrow('文件内容不是有效的备份')
    expect(s.areas).toHaveLength(1)
    expect(s.findArea(a.id)!.name).toBe('事业')
  })
  it('DAT-006 清空数据保留领域且years仅当前活跃年', () => {
    const s = emptyStore()
    const area = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = s.addGoal({ name: 'G', areaId: area.id, year: 2026 })
    const kr = s.addKeyResult({ name: 'KR', goalId: goal.id, year: 2026 })
    s.addTask({ title: 'T', krId: kr.id })
    s.addProject({ name: 'P', code: 'ABC' })
    s.saveReview({ keyResultId: kr.id, year: 2026, month: 11, goal: '', result: 'x', analysis: '', progress: 30 })
    const currentYear = s.activeYear
    s.clearAll()
    expect([s.goals, s.projects, s.keyResults, s.tasks]).toEqual([[], [], [], []])
    expect(s.years).toEqual([currentYear])
    expect(s.areas).toHaveLength(1)
  })
  it('DAT-008 内置示例数据规格符合约定', () => {
    const s = emptyStore()
    s.resetToSeed()
    const year = new Date().getFullYear()
    expect(s.areas.map((a) => [a.name, a.letter])).toEqual([['事业', 'W'], ['健康', 'H']])
    expect(s.goals.map((g) => g.code).sort()).toEqual([`O-H1`, `O-W1`])
    expect(s.keyResults).toHaveLength(4)
    expect(s.tasks).toHaveLength(3)
    expect(s.tasks.filter((t) => t.type === '循环任务')).toHaveLength(1)
    expect(s.tasks.filter((t) => t.krId)).toHaveLength(1)
    expect(s.tasks.filter((t) => !t.krId && t.type === '专项任务')).toHaveLength(1)
    expect(s.keyResults.every((k) => k.reviews.length === 0)).toBe(true)
    expect(s.exportSnapshot().defaultYear).toBe(year)
  })
  it('DAT-010 本地数据非法回退空快照而非示例', () => {
    let memory = new Map<string, string>()
    memory.set(STORAGE_KEY, '{broken') // 启动前 localStorage 已是非法 JSON
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value) },
      removeItem: (key: string) => memory.delete(key), clear: () => memory.clear()
    })
    setActivePinia(createPinia())
    const s = useOkrStore()
    expect(s.areas).toHaveLength(0)
    expect(s.goals).toHaveLength(0)
    expect(s.exportSnapshot().keyResults).toHaveLength(0)
    vi.unstubAllGlobals()
  })
  it('DAT-011 旧版本存储键不被读取', () => {
    let memory = new Map<string, string>()
    const oldKey = 'okr-workbench:v1'
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value) },
      removeItem: (key: string) => memory.delete(key), clear: () => memory.clear()
    })
    setActivePinia(createPinia())
    const s = useOkrStore()
    s.clearAll()
    // 写入旧键数据
    const oldData = { dataVersion: 1, defaultYear: 2020, years: [2020], areas: [{ id: 'old', name: '旧领域', letter: 'O', icon: '', color: '' }], goals: [], projects: [], keyResults: [], tasks: [] }
    memory.set(oldKey, JSON.stringify(oldData))
    setActivePinia(createPinia())
    const reloaded = useOkrStore()
    expect(memory.get(STORAGE_KEY)).not.toContain('旧领域')
    vi.unstubAllGlobals()
  })
  it('DAT-012 每次数据变更后立即写回localStorage', () => {
    let memory = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value) },
      removeItem: (key: string) => memory.delete(key), clear: () => memory.clear()
    })
    setActivePinia(createPinia())
    const s = useOkrStore()
    s.clearAll()
    s.addArea({ name: '持久领域', letter: 'P', icon: '', color: '' })
    expect(memory.get(STORAGE_KEY)).toContain('持久领域')
    s.addGoal({ name: '持久目标', areaId: s.areas[0].id, year: 2026 })
    expect(memory.get(STORAGE_KEY)).toContain('持久目标')
    vi.unstubAllGlobals()
  })
  it('DAT-013 导出备份为深拷贝修改不影响当前数据', () => {
    const s = emptyStore()
    const a = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const backup = s.exportSnapshot()
    backup.areas[0].name = '篡改'
    expect(s.findArea(a.id)!.name).toBe('事业')
  })
})

describe('安全异常 SEC', () => {
  it('SEC-003 导入备份含恶意字段被有效性校验拦截', () => {
    const s = emptyStore()
    const a = s.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const malicious = {
      dataVersion: 1, defaultYear: 2026, years: [2026],
      areas: [{ id: 'a1', name: '<script>alert(1)</script>', letter: 'X', icon: '', color: '' }],
      goals: [{ id: 'g1', year: 2026, areaId: '不存在', code: 'bad', name: 'x' }],
      projects: [], keyResults: [], tasks: []
    }
    expect(() => s.importSnapshot(malicious)).toThrow('文件内容不是有效的备份')
    expect(s.areas).toHaveLength(1)
    expect(s.findArea(a.id)!.name).toBe('事业')
  })
})
