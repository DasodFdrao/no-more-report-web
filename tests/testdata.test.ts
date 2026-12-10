import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOkrStore } from '@/stores/okr'
import { isHighPriority } from '@/utils/area'
import { todayISO } from '@/utils/date'
import richDataset from '../docs/test/testdata/01-rich-dataset.json'
import emptySpecialDataset from '../docs/test/testdata/02-focus-empty-special.json'
import noAreasDataset from '../docs/test/testdata/03-no-areas.json'
import areasNoGoalsDataset from '../docs/test/testdata/04-areas-no-goals.json'

const year = new Date().getFullYear()

describe('丰富测试数据集（01-rich-dataset.json）', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('通过快照有效性校验并完整载入', () => {
    const store = useOkrStore()
    expect(() => store.importSnapshot(richDataset)).not.toThrow()
    expect(store.areas).toHaveLength(8)
    expect(store.goals).toHaveLength(12)
    expect(store.projects).toHaveLength(5)
    expect(store.keyResults).toHaveLength(21)
    expect(store.tasks).toHaveLength(45)
    expect(store.exportSnapshot()).toEqual(richDataset)
  })

  it('引用一致、任务编号唯一、清单进度与勾选比例一致', () => {
    const store = useOkrStore()
    store.importSnapshot(richDataset)
    const snapshot = store.exportSnapshot()
    const areaIds = new Set(snapshot.areas.map((item) => item.id))
    const goalIds = new Set(snapshot.goals.map((item) => item.id))
    const krIds = new Set(snapshot.keyResults.map((item) => item.id))
    const projectIds = new Set(snapshot.projects.map((item) => item.id))

    expect(new Set(snapshot.tasks.map((task) => task.code)).size).toBe(snapshot.tasks.length)
    expect(snapshot.goals.every((goal) => areaIds.has(goal.areaId))).toBe(true)
    expect(snapshot.keyResults.every((kr) => goalIds.has(kr.goalId))).toBe(true)
    for (const task of snapshot.tasks) {
      if (task.krId) expect(krIds.has(task.krId)).toBe(true)
      if (task.projectId) expect(projectIds.has(task.projectId)).toBe(true)
      if (task.type === '循环任务') {
        expect(task.dueDate).toBe('')
        expect(task.cycleRule).not.toBeNull()
      } else {
        expect(task.cycleRule).toBeNull()
        if (task.checklist.length) {
          expect(task.progress).toBe(Math.round(task.checklist.filter((i) => i.done).length / task.checklist.length * 100))
        }
      }
    }
  })

  it('今日聚焦数量与种类充足：专项/循环/高优先级/五档优先级全覆盖', () => {
    const store = useOkrStore()
    store.importSnapshot(richDataset)
    const focus = store.getFocusTasks(todayISO())
    const special = focus.filter((task) => task.type === '专项任务')
    const recurring = focus.filter((task) => task.type === '循环任务')

    expect(focus.length).toBeGreaterThanOrEqual(20)
    expect(special.length).toBeGreaterThanOrEqual(12)
    expect(recurring.length).toBeGreaterThanOrEqual(6)
    expect(focus.filter((task) => isHighPriority(task.priority)).length).toBeGreaterThanOrEqual(8)
    expect(new Set(focus.map((task) => task.priority)).size).toBe(5)
    expect(new Set(focus.map((task) => task.cycleRule?.freq).filter(Boolean))).toEqual(
      new Set(['daily', 'weekdays', 'weekly', 'monthly', 'every_n_days'])
    )
    expect(special.filter((task) => task.checklist.length > 0).length).toBeGreaterThanOrEqual(8)
    expect(special.some((task) => task.krCode && task.projectCode)).toBe(true)
    expect(special.some((task) => !task.krId && !task.projectId)).toBe(true)
    expect(special.some((task) => task.dueDate < todayISO())).toBe(true)
    expect(special.some((task) => task.dueDate === todayISO())).toBe(true)
  })

  it('排除项不进入今日聚焦，且月末提醒数据覆盖三种复盘状态', () => {
    const store = useOkrStore()
    store.importSnapshot(richDataset)
    const focusIds = new Set(store.getFocusTasks(todayISO()).map((task) => task.id))
    for (const id of [
      'task-excl-01', 'task-excl-02', 'task-excl-04', 'task-excl-05',
      'task-excl-06', 'task-excl-07', 'task-excl-08', 'task-excl-09',
      'task-excl-10', 'task-excl-11', 'task-excl-12', 'task-excl-13', 'task-excl-14'
    ]) {
      expect(focusIds.has(id)).toBe(false)
    }

    const now = new Date()
    const nextYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear()
    const nextMonth = now.getMonth() === 11 ? 1 : now.getMonth() + 2
    const active = store.keyResults.filter((kr) => kr.status !== '已完成' && kr.status !== '已取消')
    const reviewedWithNextGoal = active.some((kr) =>
      kr.reviews.some((r) => r.year === now.getFullYear() && r.month === now.getMonth() + 1 && r.result.trim())
      && kr.reviews.some((r) => r.year === nextYear && r.month === nextMonth && r.goal.trim())
    )
    const reviewedWithoutNextGoal = active.some((kr) =>
      kr.reviews.some((r) => r.year === now.getFullYear() && r.month === now.getMonth() + 1 && r.result.trim())
      && !kr.reviews.some((r) => r.year === nextYear && r.month === nextMonth && r.goal.trim())
    )
    const activeUnreviewed = active.some((kr) =>
      !kr.reviews.some((r) => r.year === now.getFullYear() && r.month === now.getMonth() + 1 && r.result.trim())
    )
    expect(reviewedWithNextGoal).toBe(true)
    expect(reviewedWithoutNextGoal).toBe(true)
    expect(activeUnreviewed).toBe(true)
  })

  it('覆盖未勾选用例前置：多目标领域E、跨年与空年份、无任务项目/KR、超长文本与 emoji', () => {
    const store = useOkrStore()
    store.importSnapshot(richDataset)

    // GOAL-011 / GOAL-012 / KR-005：领域 E 当年多目标、跨年目标
    const eduArea = store.areas.find((area) => area.letter === 'E')
    expect(eduArea?.name).toBe('育儿')
    expect(store.goalsForYear(year, eduArea!.id).length).toBeGreaterThan(1)
    expect(store.goalsForYear(year + 1, eduArea!.id).length).toBeGreaterThan(0)
    const krCounts = store.goalsForYear(year, eduArea!.id).map((goal) => store.keyResults.filter((kr) => kr.goalId === goal.id).length)
    expect(new Set(krCounts).size).toBeGreaterThan(1)

    // KR-012 / OKR-002 / OKR-009：年份范围与空年份、历史年份数据
    expect(store.years).toEqual([year - 1, year, year + 1, year + 2])
    expect(store.keyResults.filter((kr) => kr.year === year - 1).length).toBeGreaterThan(0)
    expect(store.keyResults.filter((kr) => kr.year === year + 2)).toHaveLength(0)

    // PROJ-010 / BOARD-007：无任务项目与无任务的当年活跃 KR
    const newProject = store.projects.find((project) => project.code === 'NEW')
    expect(newProject).toBeDefined()
    expect(store.tasks.filter((task) => task.projectId === newProject!.id)).toHaveLength(0)
    expect(store.keyResults.some((kr) => kr.year === year && kr.status !== '已完成' && kr.status !== '已取消'
      && !store.tasks.some((task) => task.krId === kr.id))).toBe(true)

    // KR-003 / SEC-004 / SEC-005：无目标领域、超长标题与 emoji 中文
    expect(store.areas.some((area) => store.goals.every((goal) => goal.areaId !== area.id))).toBe(true)
    expect(store.tasks.some((task) => task.title.length >= 400)).toBe(true)
    expect(store.keyResults.some((kr) => kr.name.length >= 400)).toBe(true)
    expect(store.areas.some((area) => /[\u{1F300}-\u{1FAFF}]/u.test(area.name) && /[\u4e00-\u9fa5]/.test(area.name))).toBe(true)
  })
})

describe('互斥前置专用备份', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('02-focus-empty-special：今日聚焦专项任务组为空，循环任务保留', () => {
    const store = useOkrStore()
    store.importSnapshot(emptySpecialDataset)
    const focus = store.getFocusTasks(todayISO())
    expect(focus.filter((task) => task.type === '专项任务')).toHaveLength(0)
    expect(focus.filter((task) => task.type === '循环任务').length).toBeGreaterThan(0)
  })

  it('03-no-areas 与 04-areas-no-goals 均为合法快照', () => {
    const store = useOkrStore()
    expect(() => store.importSnapshot(noAreasDataset)).not.toThrow()
    expect(store.areas).toHaveLength(0)
    expect(store.goals).toHaveLength(0)
    expect(() => store.importSnapshot(areasNoGoalsDataset)).not.toThrow()
    expect(store.areas).toHaveLength(8)
    expect(store.goals).toHaveLength(0)
  })
})
