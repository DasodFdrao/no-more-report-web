import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOkrStore } from '@/stores/okr'
import { findProjectByCode, nextTaskCode, withProjectCode } from '@/utils/project'
import { isProjectCode } from '@/utils/validation'
import type { Project, Task } from '@/types'

beforeEach(() => {
  setActivePinia(createPinia())
})

function task(code: string): Task {
  return {
    id: code,
    code,
    title: code,
    projectId: '',
    krId: '',
    status: '未开始',
    progress: 0,
    priority: '🌟🌟🌟',
    startDate: '',
    dueDate: '',
    doneDate: '',
    note: '',
    type: '专项任务',
    cycleRule: null,
    checklist: [],
    lastCompletedAt: ''
  }
}

const project: Project = { id: 'p1', name: '任务看板', code: 'ABC' }

describe('项目代号校验', () => {
  it('仅接受 2–3 位大写字母', () => {
    expect(isProjectCode('AB')).toBe(true)
    expect(isProjectCode('ABC')).toBe(true)
    expect(isProjectCode('A')).toBe(false)
    expect(isProjectCode('ABCD')).toBe(false)
    expect(isProjectCode('ab')).toBe(false)
    expect(isProjectCode('A1')).toBe(false)
  })
})

describe('任务编号', () => {
  it('未关联项目使用 T- 前缀，序号补零至 3 位并取最大值加一', () => {
    expect(nextTaskCode([], [], '')).toBe('T-001')
    expect(nextTaskCode([task('T-001'), task('T-007'), task('ABC-003')], [], '')).toBe('T-008')
  })

  it('关联项目时使用项目代号前缀，独立计数', () => {
    const projects = [project]
    expect(nextTaskCode([task('T-001')], projects, 'p1')).toBe('ABC-001')
    expect(nextTaskCode([task('ABC-001'), task('ABC-004'), task('T-009')], projects, 'p1')).toBe('ABC-005')
  })

  it('项目代号变更只替换前缀、保留序号', () => {
    expect(withProjectCode('ABC-012', 'DEV')).toBe('DEV-012')
    expect(withProjectCode('T-003', 'DEV')).toBe('DEV-003')
    expect(withProjectCode('', 'DEV')).toBe('DEV-001')
  })

  it('按代号查找项目', () => {
    expect(findProjectByCode([project], 'ABC')?.id).toBe('p1')
    expect(findProjectByCode([project], 'XYZ')).toBeUndefined()
  })
})

describe('项目管理', () => {
  it('新增项目校验名称唯一与代号格式/唯一', () => {
    const store = useOkrStore()
    store.clearAll()
    store.addProject({ name: '任务看板', code: 'ABC' })
    expect(() => store.addProject({ name: '任务看板', code: 'DEF' })).toThrow('项目名称已存在')
    expect(() => store.addProject({ name: '其他', code: 'A1' })).toThrow('项目代号需为 2–3 位大写字母')
    expect(() => store.addProject({ name: '其他', code: 'ABC' })).toThrow('项目代号已存在')
  })

  it('项目有任务关联时禁止删除', () => {
    const store = useOkrStore()
    store.clearAll()
    const used = store.addProject({ name: '任务看板', code: 'ABC' })
    const empty = store.addProject({ name: '空项目', code: 'EMP' })
    store.addTask({ title: '任务', projectId: used.id })
    expect(() => store.deleteProject(used.id)).toThrow('仍有任务关联该项目')
    expect(() => store.deleteProject(empty.id)).not.toThrow()
  })

  it('改项目代号时关联任务编号同步换前缀', () => {
    const store = useOkrStore()
    store.clearAll()
    const used = store.addProject({ name: '任务看板', code: 'ABC' })
    const created = store.addTask({ title: '任务', projectId: used.id })
    store.updateProject(used.id, { code: 'DEV' })
    expect(store.findTask(created.id)!.code).toBe('DEV-001')
  })

  it('任务改换项目时编号取新前缀下最大序号 + 1', () => {
    const store = useOkrStore()
    store.clearAll()
    const first = store.addProject({ name: '任务看板', code: 'ABC' })
    const second = store.addProject({ name: '需求看板', code: 'REQ' })
    const moved = store.addTask({ title: '待转移', projectId: first.id })
    // 新项目下已有最大序号 2
    store.addTask({ title: '已有', projectId: second.id })
    store.addTask({ title: '已有二', projectId: second.id })
    store.updateTask(moved.id, { projectId: second.id })
    expect(store.findTask(moved.id)!.code).toBe('REQ-003')

    // 取消项目归属时回到 T- 前缀的全局序号
    store.updateTask(moved.id, { projectId: '' })
    expect(store.findTask(moved.id)!.code).toBe('T-001')
  })
})
