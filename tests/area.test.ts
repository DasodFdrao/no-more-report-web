import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AREA_COLOR_POOL, AREA_ICON_POOL } from '@/types'
import { useOkrStore } from '@/stores/okr'
import { isAreaLetter } from '@/utils/validation'

beforeEach(() => {
  setActivePinia(createPinia())
})

// 空领域状态：clearAll 会保留领域，这里用合法空快照导入得到干净起点
function emptyStore() {
  const store = useOkrStore()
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

describe('领域代号与图标颜色池', () => {
  it('代号仅接受 A–Z 单个大写字母', () => {
    expect(isAreaLetter('A')).toBe(true)
    expect(isAreaLetter('Z')).toBe(true)
    expect(isAreaLetter('a')).toBe(false)
    expect(isAreaLetter('AB')).toBe(false)
    expect(isAreaLetter('')).toBe(false)
  })

  it('图标池与颜色池各固定 20 项', () => {
    expect(AREA_ICON_POOL).toHaveLength(20)
    expect(AREA_COLOR_POOL).toHaveLength(20)
  })
})

describe('领域管理', () => {
  it('新增领域缺省使用池内首项图标与颜色', () => {
    const store = emptyStore()
    const area = store.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    expect(area.icon).toBe(AREA_ICON_POOL[0])
    expect(area.color).toBe(AREA_COLOR_POOL[0])
    expect(store.areas).toHaveLength(1)
  })

  it('名称与代号校验：空白、重复、非法代号均拒绝', () => {
    const store = emptyStore()
    store.addArea({ name: '事业', letter: 'W', icon: AREA_ICON_POOL[0], color: AREA_COLOR_POOL[0] })
    expect(() => store.addArea({ name: '  ', letter: 'H', icon: '', color: '' })).toThrow('领域名称不能为空')
    expect(() => store.addArea({ name: '事业', letter: 'H', icon: '', color: '' })).toThrow('领域名称已存在')
    expect(() => store.addArea({ name: '健康', letter: 'h', icon: '', color: '' })).toThrow('请选择 A–Z 的编号代号')
    expect(() => store.addArea({ name: '健康', letter: 'W', icon: '', color: '' })).toThrow('编号代号已存在')
  })

  it('改代号级联重算目标与关键结果编号，改名不影响编号', () => {
    const store = emptyStore()
    const area = store.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = store.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    const kr = store.addKeyResult({ name: '关键结果', goalId: goal.id, year: 2026 })
    store.updateArea(area.id, { name: '工作' })
    expect(store.findGoal(goal.id)!.code).toBe('O-W1')
    store.updateArea(area.id, { letter: 'C' })
    expect(store.findGoal(goal.id)!.code).toBe('O-C1')
    expect(store.findKeyResult(kr.id)!.code).toBe('O-C1-KR1')
  })

  it('领域被目标引用时禁止删除，移除目标后可删除', () => {
    const store = emptyStore()
    const area = store.addArea({ name: '事业', letter: 'W', icon: '', color: '' })
    const goal = store.addGoal({ name: '目标', areaId: area.id, year: 2026 })
    expect(() => store.deleteArea(area.id)).toThrow('仍有目标使用该领域')
    store.deleteGoal(goal.id)
    store.deleteArea(area.id)
    expect(store.areas).toHaveLength(0)
  })
})
