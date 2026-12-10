import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOkrStore } from '@/stores/okr'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('任务进度百分比', () => {
  it('关联 KR 的任务使用 KR 进度', () => {
    const store = useOkrStore()
    store.clearAll()
    const kr = store.addKr({ name: '进度 KR', year: 2040 })
    store.setKrProgress(kr.id, 65)
    const task = store.addTask({ title: '带进度的任务', krId: kr.id, dueDate: '2000-01-01' })

    const boardTask = store.getBoard(2040).tasks.find((item) => item.id === task.id)
    expect(boardTask?.progress).toBe(65)
    expect(store.getFocusTasks().find((item) => item.id === task.id)?.progress).toBe(65)
  })

  it('无关联 KR 的任务按状态推导进度', () => {
    const store = useOkrStore()
    store.clearAll()
    const pending = store.addTask({ title: '未完成', krId: '' })
    const done = store.addTask({ title: '已完成', krId: '', status: '已完成' })

    const tasks = store.getBoard(store.activeYear).tasks
    expect(tasks.find((item) => item.id === pending.id)?.progress).toBe(0)
    expect(tasks.find((item) => item.id === done.id)?.progress).toBe(100)
  })
})
