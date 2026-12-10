import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { STORAGE_KEY, useOkrStore } from '@/stores/okr'
import seedJson from '@/data/seed.json'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('store 初始化', () => {
  it('无本地数据时载入内置示例，活跃年份取默认年份', () => {
    const store = useOkrStore()
    expect(STORAGE_KEY).toBe('workbench:v1')
    expect(store.areas.map((area) => area.name)).toEqual(seedJson.areas.map((area) => area.name))
    expect(store.activeYear).toBe(seedJson.defaultYear)
    expect(store.years).toEqual(seedJson.years)
  })

  it('切换年份时自动登记新年份并保持升序', () => {
    const store = useOkrStore()
    store.setActiveYear(2031)
    expect(store.activeYear).toBe(2031)
    expect(store.years).toEqual([...seedJson.years, 2031].sort((a, b) => a - b))
  })

  it('resetToSeed 恢复示例数据，clearAll 清空业务数据但保留领域', () => {
    const store = useOkrStore()
    const area = store.addArea({ name: '旅行', letter: 'Z', icon: '', color: '' })
    store.clearAll()
    expect(store.goals).toHaveLength(0)
    expect(store.keyResults).toHaveLength(0)
    expect(store.projects).toHaveLength(0)
    expect(store.tasks).toHaveLength(0)
    expect(store.areas.map((item) => item.id)).toContain(area.id)

    store.resetToSeed()
    expect(store.areas).toHaveLength(seedJson.areas.length)
    expect(store.tasks).toHaveLength(seedJson.tasks.length)
    expect(store.activeYear).toBe(seedJson.defaultYear)
  })

  it('导出的备份是深拷贝，修改不影响 store', () => {
    const store = useOkrStore()
    const backup = store.exportSnapshot()
    backup.areas[0].name = '被改掉'
    backup.tasks.push({ ...backup.tasks[0], id: 'fake' })
    expect(store.areas[0].name).not.toBe('被改掉')
    expect(store.tasks.find((task) => task.id === 'fake')).toBeUndefined()
  })
})
