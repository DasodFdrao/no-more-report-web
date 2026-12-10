import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOkrStore } from '@/stores/okr'
import { defaultCycleRule } from '@/utils/cycle'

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

// 循环任务走真实创建路径：起算日显式给定，dueDate 由 store 保证恒为空
function recurring(store: ReturnType<typeof emptyStore>, title: string, cycleRule: ReturnType<typeof defaultCycleRule>, startDate = '2030-12-01') {
  return store.addTask({ title, type: '循环任务', cycleRule, startDate })
}

describe('今日聚焦筛选', () => {
  it('包含今日到期与已逾期，排除未来、已完成与已取消，按到期日排序', () => {
    const store = emptyStore()
    store.addTask({ title: '未来', dueDate: '2030-12-07' })
    store.addTask({ title: '今天', dueDate: '2030-12-06' })
    store.addTask({ title: '逾期', dueDate: '2030-12-01', status: '进行中' })
    store.addTask({ title: '已完成', dueDate: '2030-12-06', status: '已完成' })
    store.addTask({ title: '已取消', dueDate: '2030-12-06', status: '已取消' })

    expect(store.getFocusTasks('2030-12-06').map((task) => task.title)).toEqual(['逾期', '今天'])
  })

  it('循环任务真实创建路径不写 dueDate，按周期规则判断今日是否匹配', () => {
    const store = emptyStore()
    const daily = recurring(store, '每天', defaultCycleRule())
    const weekdays = recurring(store, '工作日', { ...defaultCycleRule(), freq: 'weekdays', weekdays: [1, 2, 3, 4, 5] })
    const weekend = recurring(store, '周末', { ...defaultCycleRule(), freq: 'weekdays', weekdays: [6, 7] })
    const monthly = recurring(store, '每月 1、15 号', { ...defaultCycleRule(), freq: 'monthly', days: [1, 15] })
    // 真实创建路径：循环任务 dueDate 恒为空
    expect(daily.dueDate).toBe('')

    // 2030-12-06 为周五
    const ids = store.getFocusTasks('2030-12-06').map((task) => task.id)
    expect(ids).toContain(daily.id)
    expect(ids).toContain(weekdays.id)
    expect(ids).not.toContain(weekend.id)
    expect(ids).not.toContain(monthly.id) // 6 号不是 1/15 号，不再天天逾期
  })

  it('起算日之后的日期才匹配，之前的日期不命中', () => {
    const store = emptyStore()
    const daily = recurring(store, '每天', defaultCycleRule(), '2030-12-05')
    expect(store.getFocusTasks('2030-12-04').map((task) => task.id)).not.toContain(daily.id)
    expect(store.getFocusTasks('2030-12-06').map((task) => task.id)).toContain(daily.id)
  })

  it('every_n_days 按起算日间隔命中', () => {
    const store = emptyStore()
    const everyN = recurring(store, '每三天', { ...defaultCycleRule(), freq: 'every_n_days', interval: 3 }, '2030-12-01')
    expect(store.getFocusTasks('2030-12-04').map((task) => task.id)).toContain(everyN.id) // 第 3 天
    expect(store.getFocusTasks('2030-12-07').map((task) => task.id)).toContain(everyN.id) // 第 6 天
    expect(store.getFocusTasks('2030-12-06').map((task) => task.id)).not.toContain(everyN.id) // 第 5 天不命中
  })

  it('本周已完成的每周任务不再出现在今日聚焦', () => {
    const store = emptyStore()
    const rule = { ...defaultCycleRule(), freq: 'weekly' as const }
    const doneThisWeek = recurring(store, '本周已完成', rule)
    const doneLastWeek = recurring(store, '上周完成', rule)
    store.updateTask(doneThisWeek.id, { lastCompletedAt: '2030-12-05' })
    store.updateTask(doneLastWeek.id, { lastCompletedAt: '2030-11-28' })

    const ids = store.getFocusTasks('2030-12-06').map((task) => task.id)
    expect(ids).not.toContain(doneThisWeek.id)
    expect(ids).toContain(doneLastWeek.id)
  })

  it('完成当天不再出现在聚焦，weekdays 不会当天再次到期（P0-3）', () => {
    const store = emptyStore()
    const task = recurring(store, '周一任务', { ...defaultCycleRule(), freq: 'weekdays', weekdays: [5] }, '2030-12-06') // 周五
    expect(store.getFocusTasks('2030-12-06').map((t) => t.id)).toContain(task.id)
    // 以固定的完成日验证「完成当天不再命中」守卫（与真实完成写入 todayISO 行为一致）
    store.updateTask(task.id, { lastCompletedAt: '2030-12-06' })
    expect(store.getFocusTasks('2030-12-06').map((t) => t.id)).not.toContain(task.id)
  })

  it('延迟完成的循环任务不会因刷新到期日落在过去而反复逾期（P0-2）', () => {
    const store = emptyStore()
    const task = recurring(store, '每天', defaultCycleRule(), '2030-12-01')
    // 模拟拖到 12-21 才完成
    store.completeCycleTask(task.id)
    const updated = store.findTask(task.id)!
    expect(updated.dueDate).toBe('') // 循环任务不落库到期日
    expect(updated.lastCompletedAt).toBeTruthy()
    expect(updated.status).toBe('未开始')
  })
})

describe('月末复盘提醒', () => {
  it('仅在月末最后两天提示未复盘且未结束的关键结果', () => {
    const store = emptyStore()
    store.addGoal({ name: '目标', areaId: store.addArea({ name: '事业', letter: 'W', icon: '', color: '' }).id, year: 2030 })
    const goalId = store.goals[0].id
    store.addKeyResult({ name: '未复盘', goalId, year: 2030, status: '进行中' })
    store.addKeyResult({ name: '已完成', goalId, year: 2030, status: '已完成' })
    store.addKeyResult({ name: '已取消', goalId, year: 2030, status: '已取消' })

    expect(store.getMonthEndReviewKrs(2030, new Date(2030, 11, 30)).map((kr) => kr.name)).toEqual(['未复盘'])
    expect(store.getMonthEndReviewKrs(2030, new Date(2030, 11, 27))).toEqual([])
  })
})
