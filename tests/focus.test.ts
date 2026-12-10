import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOkrStore } from '@/stores/okr'
import { buildCycleRule, defaultCycleRule } from '@/utils/cycle'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('今日聚焦', () => {
  it('includes active tasks due today or overdue, but not future or closed ones', () => {
    const store = useOkrStore()
    store.clearAll()
    const kr = store.addKr({ name: 'KR', year: 2030 })
    store.addTask({ title: '今天', krId: kr.id, status: '进行中', dueDate: '2030-12-06' })
    store.addTask({ title: '逾期', krId: kr.id, status: '待开始', dueDate: '2030-12-05' })
    store.addTask({ title: '未来', krId: kr.id, status: '待开始', dueDate: '2030-12-07' })
    store.addTask({ title: '完成', krId: kr.id, status: '已完成', dueDate: '2030-12-06' })
    store.addTask({ title: '取消', krId: kr.id, status: '已取消', dueDate: '2030-12-06' })

    expect(store.getFocusTasks('2030-12-06').map((task) => task.title)).toEqual(['逾期', '今天'])
  })

  it('includes cyclic tasks scheduled today even without a due date', () => {
    const store = useOkrStore()
    store.clearAll()
    const task = store.addTask({
      title: '每天喝水',
      type: '循环任务',
      cycleRule: buildCycleRule({ ...defaultCycleRule(), freq: 'daily' })
    })

    expect(store.getFocusTasks('2030-12-06').map((item) => item.id)).toContain(task.id)
  })

  it('only lists unreviewed active KRs in the last two days of a month', () => {
    const store = useOkrStore()
    store.clearAll()
    store.addKr({ name: '未复盘', year: 2030, status: '进行中', monthlyReview: false })
    store.addKr({ name: '已复盘', year: 2030, status: '进行中', monthlyReview: true })
    store.addKr({ name: '已完成', year: 2030, status: '已完成', monthlyReview: false })
    store.addKr({ name: '已取消', year: 2030, status: '已取消', monthlyReview: false })

    expect(store.getMonthEndReviewKrs(2030, new Date(2030, 11, 30)).map((kr) => kr.name)).toEqual(['未复盘'])
    expect(store.getMonthEndReviewKrs(2030, new Date(2030, 11, 28))).toEqual([])
  })

  it('reminds about active KRs without a next-month goal in the current month', () => {
    const store = useOkrStore()
    store.clearAll()
    const missing = store.addKr({ name: '缺目标', year: 2030, status: '进行中' })
    const planned = store.addKr({ name: '有目标', year: 2030, status: '进行中' })
    store.addKr({ name: '已完成', year: 2030, status: '已完成' })
    store.saveReview({
      year: 2030,
      month: 12,
      krId: planned.id,
      goal: '',
      result: '已完成',
      analysis: '',
      nextGoal: '下月继续推进'
    })

    expect(store.getNextGoalKrs(2030, new Date(2030, 11, 30)).map((kr) => kr.id)).toEqual([missing.id])
    expect(store.getNextGoalKrs(2030, new Date(2030, 11, 28))).toEqual([])
    expect(store.listReviews(2030, planned.id)[0].nextGoal).toBe('下月继续推进')
  })
})
