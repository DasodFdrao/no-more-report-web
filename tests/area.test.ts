import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOkrStore } from '@/stores/okr'
import { DEFAULT_AREAS } from '@/types'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('custom areas', () => {
  it('starts with the default areas and keeps their icon and color', () => {
    const store = useOkrStore()
    expect(store.areas.map((area) => area.name)).toEqual(DEFAULT_AREAS.map((area) => area.name))
    expect(store.areas.every((area) => area.icon && area.color)).toBe(true)
  })

  it('adds an area with an auto-assigned icon and color, rejecting duplicates', () => {
    const store = useOkrStore()
    const area = store.addArea('学习')
    expect(area.name).toBe('学习')
    expect(area.icon).toBeTruthy()
    expect(area.color).toMatch(/^#[0-9a-f]{6}$/i)
    expect(() => store.addArea('  学习  ')).toThrow()
  })

  it('renames an area and migrates KRs that used the old name', () => {
    const store = useOkrStore()
    const kr = store.addKr({ name: '测试 KR', area: '事业' })
    const area = store.areas.find((item) => item.name === '事业')!
    store.renameArea(area.id, '主业')

    expect(store.items.find((item) => item.id === kr.id)?.area).toBe('主业')
    expect(store.areas.map((item) => item.name)).toContain('主业')
    expect(store.areas.map((item) => item.name)).not.toContain('事业')
  })

  it('refuses to delete an area still used by a KR', () => {
    const store = useOkrStore()
    store.addKr({ name: '测试 KR', area: '健康' })
    const area = store.areas.find((item) => item.name === '健康')!
    expect(() => store.deleteArea(area.id)).toThrow()
    expect(store.areas.map((item) => item.name)).toContain('健康')
  })

  it('deletes an unused area and allows changing its icon and color', () => {
    const store = useOkrStore()
    const area = store.addArea('旅行')
    store.updateArea(area.id, { icon: 'mdi-airplane', color: '#123456' })
    expect(store.areas.find((item) => item.id === area.id)).toMatchObject({
      icon: 'mdi-airplane',
      color: '#123456'
    })

    store.deleteArea(area.id)
    expect(store.areas.map((item) => item.name)).not.toContain('旅行')
  })

  it('repairs old backups without areas and preserves unknown area names from KRs', () => {
    const store = useOkrStore()
    const backup = store.exportSnapshot()
    delete (backup as unknown as Record<string, unknown>).areas
    backup.items = [{ ...backup.items[0], area: '公益' }]

    store.importSnapshot(backup)
    expect(store.areas.map((item) => item.name)).toEqual([
      ...DEFAULT_AREAS.map((item) => item.name),
      '公益'
    ])
  })

  it('keeps custom areas after clearing data and uses them in stats and board filters', () => {
    const store = useOkrStore()
    const area = store.addArea('公益')
    store.clearAll()
    expect(store.areas.map((item) => item.name)).toContain('公益')

    store.addKr({ name: '公益 KR', area: '公益', progress: 40 })
    expect(store.getDashboard(store.activeYear).areaStats.map((stat) => stat.area)).toContain('公益')
    expect(store.getBoard(store.activeYear).areas).toContain('公益')
    expect(area.id).toBeTruthy()
  })
})
