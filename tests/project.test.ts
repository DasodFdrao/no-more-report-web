import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useOkrStore } from '@/stores/okr'
import { extractProject, normalizeProjectCode } from '@/utils/project'

beforeEach(() => {
  setActivePinia(createPinia())
})

describe('项目字段迁移', () => {
  it('从标题前缀抽取项目名并去掉前缀', () => {
    expect(extractProject('【别想过期】添加分类功能')).toEqual({ title: '添加分类功能', project: '别想过期' })
    expect(extractProject('  普通任务  ')).toEqual({ title: '  普通任务  ', project: '' })
    expect(extractProject('')).toEqual({ title: '', project: '' })
  })

  it('代号只保留前三个大写字母', () => {
    expect(normalizeProjectCode('bxg')).toBe('BXG')
    expect(normalizeProjectCode('b-x g9')).toBe('BXG')
    expect(normalizeProjectCode('ABCDE')).toBe('ABC')
    expect(normalizeProjectCode('')).toBe('')
  })

  it('导入旧备份时抽取项目名并清理标题', () => {
    const store = useOkrStore()
    const backup = store.exportSnapshot()
    backup.tasks = [{
      id: 'legacy-1',
      no: 'T-999',
      title: '【别想过期】旧任务',
      krId: '',
      status: '待开始',
      priority: '🌟🌟🌟',
      dueDate: '',
      doneDate: '',
      note: '',
      type: '专项任务',
      cycleRule: '',
      checklist: []
    }] as unknown as typeof backup.tasks
    store.importSnapshot(backup)

    expect(store.tasks[0].title).toBe('旧任务')
    expect(store.tasks[0].project).toBe('别想过期')
    expect(store.tasks[0].projectCode).toBe('')
    expect(store.tasks[0].no).toBe('T-999')
  })
})

describe('项目任务编号', () => {
  it('按项目代号独立递增，无代号任务仍用全局编号', () => {
    const store = useOkrStore()
    store.clearAll()
    const plain = store.addTask({ title: '临时任务' })
    const first = store.addTask({ title: '任务一', project: '别想过期', projectCode: 'bxg' })
    const second = store.addTask({ title: '任务二', project: '别想过期', projectCode: 'BXG' })
    const other = store.addTask({ title: '任务三', project: '世界观', projectCode: 'SJG' })

    expect(plain.no).toBe('T-001')
    expect(first.no).toBe('BXG-001')
    expect(second.no).toBe('BXG-002')
    expect(other.no).toBe('SJG-001')
  })

  it('编辑任务填入代号时补发项目编号，清空代号时回到全局编号', () => {
    const store = useOkrStore()
    store.clearAll()
    const task = store.addTask({ title: '任务', no: 'T-001' })

    store.updateTask(task.id, { project: '别想过期', projectCode: 'bqg' })
    expect(store.tasks[0].no).toBe('BQG-001')

    store.updateTask(task.id, { projectCode: '' })
    expect(store.tasks[0].no).toBe('T-001')
  })

  it('同项目已有编号时继续递增，不重复已有序号', () => {
    const store = useOkrStore()
    store.clearAll()
    store.addTask({ title: '已有', project: '别想过期', projectCode: 'BXG', no: 'BXG-003' })
    const next = store.addTask({ title: '新增', project: '别想过期', projectCode: 'BXG' })

    expect(next.no).toBe('BXG-004')
  })
})
