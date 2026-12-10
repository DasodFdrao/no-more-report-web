import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import seedJson from '@/data/seed.json'
import {
  AREA_COLOR_POOL,
  AREA_ICON_POOL,
  DEFAULT_AREAS,
  type Area,
  type BoardSnapshot,
  type DashboardSnapshot,
  type GoalGroup,
  type Kr,
  type KrStatus,
  type OkrSnapshot,
  type Review,
  type Task,
  type TaskStatus,
  type TaskWithContext
} from '@/types'
import { isLastTwoDaysOfMonth, isOverdue, todayISO } from '@/utils/date'
import { buildCycleRule, defaultCycleRule, nextDueDate, parseCycleRule } from '@/utils/cycle'
import { extractProject, normalizeProjectCode } from '@/utils/project'

export const STORAGE_KEY = 'okr-workbench:v1'
const SCHEMA_VERSION = 1
const seed = seedJson as unknown as OkrSnapshot

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function uid(prefix: string): string {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().replace(/-/g, '')
    : Math.random().toString(36).slice(2)
  return `${prefix}-${random}`
}

function clampProgress(value: unknown): number {
  const number = Number(value)
  if (!Number.isFinite(number)) return 0
  return Math.min(100, Math.max(0, Math.round(number)))
}

// 旧备份没有 areas 字段；KR 里出现但领域表里没有的名字也要补回来，避免数据丢失
function normalizeAreas(value: unknown, items: Kr[]): Area[] {
  const source = Array.isArray(value) ? (value as Area[]) : clone(DEFAULT_AREAS)
  const areas: Area[] = []
  const append = (name: string, id?: string, icon?: string, color?: string): void => {
    const index = areas.length
    areas.push({
      id: id || uid('area'),
      name,
      icon: icon || AREA_ICON_POOL[index % AREA_ICON_POOL.length],
      color: color || AREA_COLOR_POOL[index % AREA_COLOR_POOL.length]
    })
  }
  for (const item of source) {
    const name = String(item?.name || '').trim()
    if (name && !areas.some((area) => area.name === name)) {
      append(name, item.id, item.icon, item.color)
    }
  }
  for (const item of items) {
    const name = String(item?.area || '').trim()
    if (name && !areas.some((area) => area.name === name)) append(name)
  }
  return areas
}

function normalizeSnapshot(value: unknown): OkrSnapshot | null {
  if (!value || typeof value !== 'object') return null
  const raw = value as Partial<OkrSnapshot>
  if (!Array.isArray(raw.items) || !Array.isArray(raw.tasks)) return null
  const years = Array.isArray(raw.years)
    ? raw.years.map(Number).filter(Boolean)
    : Array.from(new Set(raw.items.map((item) => Number(item.year)).filter(Boolean)))
  const defaultYear = Number(raw.defaultYear) || years[0] || new Date().getFullYear()

  return {
    schemaVersion: SCHEMA_VERSION,
    defaultYear,
    years: years.length ? years : [defaultYear],
    areas: normalizeAreas(raw.areas, raw.items as Kr[]),
    items: (raw.items as Kr[]).map((item) => ({
      ...item,
      progress: clampProgress(item.progress),
      monthlyReview: Boolean(item.monthlyReview)
    })),
    tasks: (raw.tasks as Task[]).map((task) => {
      const extracted = extractProject(task.title || '')
      return {
        ...task,
        title: extracted.title,
        project: task.project || extracted.project,
        projectCode: normalizeProjectCode(task.projectCode || ''),
        checklist: Array.isArray(task.checklist) ? task.checklist : []
      }
    }),
    reviews: Array.isArray(raw.reviews)
      ? (raw.reviews as Review[]).map((review) => ({ ...review, nextGoal: review.nextGoal || '' }))
      : []
  }
}

function emptySnapshot(year: number): OkrSnapshot {
  return {
    schemaVersion: SCHEMA_VERSION,
    defaultYear: year,
    years: [year],
    areas: clone(DEFAULT_AREAS),
    items: [],
    tasks: [],
    reviews: []
  }
}

function readSnapshot(): OkrSnapshot {
  const fallback = normalizeSnapshot(seed) ?? clone(seed)
  if (typeof localStorage === 'undefined') return fallback
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = normalizeSnapshot(JSON.parse(raw))
      if (parsed) return parsed
    }
  } catch (error) {
    console.warn('OKR 本地数据读取失败，已使用初始数据。', error)
  }
  return fallback
}

export const useOkrStore = defineStore('okr', () => {
  const snapshot = ref<OkrSnapshot>(readSnapshot())
  const activeYear = ref(
    snapshot.value.years.includes(snapshot.value.defaultYear)
      ? snapshot.value.defaultYear
      : Math.max(...snapshot.value.years)
  )

  const years = computed(() => snapshot.value.years.slice().sort((a, b) => a - b))
  const areas = computed(() => snapshot.value.areas)
  const items = computed(() => snapshot.value.items)
  const tasks = computed(() => snapshot.value.tasks)
  const reviews = computed(() => snapshot.value.reviews)

  function persist(): void {
    if (typeof localStorage === 'undefined') return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot.value))
    } catch (error) {
      console.warn('OKR 本地数据保存失败。', error)
    }
  }

  function ensureYear(year: number): void {
    if (!snapshot.value.years.includes(year)) {
      snapshot.value.years.push(year)
      snapshot.value.years.sort((a, b) => a - b)
    }
  }

  function setActiveYear(year: number): void {
    activeYear.value = year
    ensureYear(year)
    persist()
  }

  function findArea(id: string): Area | undefined {
    return snapshot.value.areas.find((area) => area.id === id)
  }

  function addArea(rawName: string): Area {
    const name = String(rawName || '').trim()
    if (!name) throw new Error('领域名称不能为空')
    if (snapshot.value.areas.some((area) => area.name === name)) throw new Error('领域名称已存在')
    const index = snapshot.value.areas.length
    const area: Area = {
      id: uid('area'),
      name,
      icon: AREA_ICON_POOL[index % AREA_ICON_POOL.length],
      color: AREA_COLOR_POOL[index % AREA_COLOR_POOL.length]
    }
    snapshot.value.areas.push(area)
    persist()
    return area
  }

  function renameArea(id: string, rawName: string): void {
    const area = findArea(id)
    if (!area) return
    const name = String(rawName || '').trim()
    if (!name) return
    if (snapshot.value.areas.some((item) => item.id !== id && item.name === name)) throw new Error('领域名称已存在')
    const previous = area.name
    area.name = name
    for (const item of snapshot.value.items) {
      if (item.area === previous) item.area = name
    }
    persist()
  }

  function updateArea(id: string, patch: Partial<Pick<Area, 'icon' | 'color'>>): void {
    const area = findArea(id)
    if (!area) return
    if (patch.icon !== undefined) area.icon = patch.icon
    if (patch.color !== undefined) area.color = patch.color
    persist()
  }

  function deleteArea(id: string): void {
    const area = findArea(id)
    if (!area) return
    if (snapshot.value.items.some((item) => item.area === area.name)) {
      throw new Error('仍有 KR 使用该领域，请先修改它们的领域')
    }
    snapshot.value.areas = snapshot.value.areas.filter((item) => item.id !== id)
    persist()
  }

  function findKr(id: string): Kr | undefined {
    return snapshot.value.items.find((item) => item.id === id)
  }

  function findTask(id: string): Task | undefined {
    return snapshot.value.tasks.find((task) => task.id === id)
  }

  function nextTaskNo(projectCode = ''): string {
    const prefix = projectCode ? `${projectCode}-` : 'T-'
    const max = snapshot.value.tasks.reduce((result, task) => {
      const match = new RegExp(`^${prefix}(\\d+)$`).exec(task.no || '')
      return match ? Math.max(result, Number(match[1])) : result
    }, 0)
    return `${prefix}${String(max + 1).padStart(3, '0')}`
  }

  function addKr(values: Partial<Kr>): Kr {
    const name = String(values.name || '').trim()
    if (!name) throw new Error('请填写 KR 名称')
    const year = Number(values.year) || activeYear.value
    const kr: Kr = {
      id: values.id || uid('kr'),
      year,
      name,
      area: values.area || snapshot.value.areas[0]?.name || '',
      goalId: values.goalId || '',
      goalName: values.goalName || '',
      krNo: values.krNo || `KR${snapshot.value.items.filter((item) => item.year === year).length + 1}`,
      status: values.status || '未开始',
      progress: clampProgress(values.progress),
      monthlyReview: Boolean(values.monthlyReview)
    }
    snapshot.value.items.push(kr)
    ensureYear(year)
    persist()
    return kr
  }

  function updateKr(id: string, values: Partial<Kr>): void {
    const kr = findKr(id)
    if (!kr) return
    if (values.name !== undefined) kr.name = String(values.name).trim() || kr.name
    if (values.area !== undefined) kr.area = values.area
    if (values.goalId !== undefined) kr.goalId = values.goalId
    if (values.goalName !== undefined) kr.goalName = values.goalName
    if (values.krNo !== undefined) kr.krNo = values.krNo
    if (values.status !== undefined) kr.status = values.status
    if (values.progress !== undefined) kr.progress = clampProgress(values.progress)
    if (values.monthlyReview !== undefined) kr.monthlyReview = Boolean(values.monthlyReview)
    persist()
  }

  function deleteKr(id: string): void {
    snapshot.value.items = snapshot.value.items.filter((item) => item.id !== id)
    snapshot.value.tasks = snapshot.value.tasks.filter((task) => task.krId !== id)
    snapshot.value.reviews = snapshot.value.reviews.filter((review) => review.krId !== id)
    persist()
  }

  function setKrProgress(id: string, progress: number): void {
    updateKr(id, { progress: clampProgress(progress) })
  }

  function cycleKrStatus(id: string): void {
    const kr = findKr(id)
    if (!kr) return
    const order: KrStatus[] = ['未开始', '进行中', '已完成', '已取消']
    const next = order[(order.indexOf(kr.status) + 1) % order.length]
    updateKr(id, { status: next, progress: next === '已完成' ? 100 : kr.progress })
  }

  function toggleReviewFlag(id: string): void {
    const kr = findKr(id)
    if (kr) updateKr(id, { monthlyReview: !kr.monthlyReview })
  }

  function addTask(values: Partial<Task>): Task {
    const title = String(values.title || '').trim()
    if (!title) throw new Error('请填写任务名称')
    const type = values.type === '循环任务' ? '循环任务' : '专项任务'
    const status = values.status || '待开始'
    const projectCode = normalizeProjectCode(values.projectCode || '')
    const task: Task = {
      id: values.id || uid('task'),
      no: values.no || nextTaskNo(projectCode),
      title,
      project: values.project || '',
      projectCode,
      krId: values.krId || '',
      status,
      priority: values.priority || '🌟🌟🌟',
      dueDate: values.dueDate || '',
      doneDate: status === '已完成' ? todayISO() : '',
      note: values.note || '',
      type,
      cycleRule: type === '循环任务' ? values.cycleRule || buildCycleRule(defaultCycleRule()) : '',
      checklist: type === '专项任务' ? (values.checklist || []).filter((item) => item.text.trim()) : [],
      lastCompletedAt: values.lastCompletedAt || ''
    }
    snapshot.value.tasks.push(task)
    persist()
    return task
  }

  function updateTask(id: string, values: Partial<Task>): void {
    const task = findTask(id)
    if (!task) return
    const previousCode = task.projectCode
    Object.assign(task, values)
    task.title = String(task.title || '').trim() || task.title
    if (values.project !== undefined) task.project = String(values.project || '').trim()
    task.projectCode = normalizeProjectCode(task.projectCode || '')
    if (task.projectCode !== previousCode) {
      const prefix = task.projectCode ? `${task.projectCode}-` : 'T-'
      if (!new RegExp(`^${prefix}\\d+$`).test(task.no || '')) task.no = nextTaskNo(task.projectCode)
    }
    if (values.status !== undefined) {
      task.doneDate = task.status === '已完成' ? todayISO() : ''
    }
    if (values.type !== undefined) {
      if (task.type !== '专项任务') task.checklist = []
      if (task.type !== '循环任务') task.cycleRule = ''
    }
    persist()
  }

  function setTaskStatus(id: string, status: TaskStatus): void {
    const task = findTask(id)
    if (task && task.type === '循环任务' && status === '已完成') {
      completeCycleTask(id)
      return
    }
    updateTask(id, { status })
  }

  function completeCycleTask(id: string): void {
    const task = findTask(id)
    if (!task) return
    const next = nextDueDate(parseCycleRule(task.cycleRule), todayISO())
    updateTask(id, { status: '待开始', dueDate: next, doneDate: '', lastCompletedAt: todayISO() })
  }

  function advanceTask(id: string): void {
    const task = findTask(id)
    if (!task) return
    if (task.status === '待开始') {
      updateTask(id, { status: '进行中' })
    } else if (task.status === '进行中') {
      if (task.type === '循环任务') completeCycleTask(id)
      else updateTask(id, { status: '已完成' })
    } else {
      updateTask(id, { status: '待开始' })
    }
  }

  function restoreTask(id: string): void {
    updateTask(id, { status: '待开始', doneDate: '' })
  }

  function deleteTask(id: string): void {
    snapshot.value.tasks = snapshot.value.tasks.filter((task) => task.id !== id)
    persist()
  }

  function toggleChecklistItem(taskId: string, index: number, done: boolean): void {
    const task = findTask(taskId)
    if (!task?.checklist[index]) return
    task.checklist[index].done = done
    persist()
  }

  function listReviews(year: number, krId: string): Review[] {
    return snapshot.value.reviews
      .filter((review) => review.year === year && review.krId === krId)
      .sort((a, b) => a.month - b.month)
  }

  function reviewedCount(year: number, krId: string): number {
    return listReviews(year, krId).filter((review) => review.result.trim()).length
  }

  function saveReview(
    values: Pick<Review, 'year' | 'month' | 'krId' | 'goal' | 'result' | 'analysis'> & Partial<Pick<Review, 'nextGoal'>>
  ): void {
    const existing = snapshot.value.reviews.find(
      (review) => review.year === values.year && review.month === values.month && review.krId === values.krId
    )
    const nextGoal = values.nextGoal || ''
    if (existing) {
      Object.assign(existing, { goal: values.goal, result: values.result, analysis: values.analysis, nextGoal })
    } else {
      snapshot.value.reviews.push({ id: uid('review'), ...values, nextGoal })
    }
    ensureYear(values.year)
    persist()
  }

  function deleteReview(id: string): void {
    snapshot.value.reviews = snapshot.value.reviews.filter((review) => review.id !== id)
    persist()
  }

  function syncKrProgress(krId: string): number {
    const related = snapshot.value.tasks.filter((task) => task.krId === krId)
    const progress = related.length
      ? Math.round((related.filter((task) => task.status === '已完成').length / related.length) * 100)
      : 0
    updateKr(krId, { progress })
    return progress
  }

  function getDashboard(year = activeYear.value): DashboardSnapshot {
    const list = snapshot.value.items.filter((item) => item.year === year)
    const total = list.length
    const overall = total
      ? Math.round(list.reduce((sum, item) => sum + Number(item.progress || 0), 0) / total)
      : 0

    const areaStats = snapshot.value.areas.map(({ name: area }) => {
      const areaItems = list.filter((item) => item.area === area)
      return {
        area,
        total: areaItems.length,
        done: areaItems.filter((item) => item.status === '已完成').length,
        active: areaItems.filter((item) => item.status === '进行中').length,
        progress: areaItems.length
          ? Math.round(areaItems.reduce((sum, item) => sum + Number(item.progress || 0), 0) / areaItems.length)
          : 0
      }
    })

    const groupMap = new Map<string, GoalGroup>()
    for (const item of list) {
      const key = item.goalId || '__ungrouped__'
      if (!groupMap.has(key)) {
        groupMap.set(key, {
          goalId: item.goalId,
          goalName: item.goalName || '未分组目标',
          area: item.area,
          count: 0,
          items: []
        })
      }
      const group = groupMap.get(key)!
      group.count += 1
      group.items.push(item)
    }

    const krIds = new Set(list.map((item) => item.id))
    const yearTasks = snapshot.value.tasks.filter((task) => !task.krId || krIds.has(task.krId))

    return {
      year,
      total,
      overall,
      done: list.filter((item) => item.status === '已完成').length,
      active: list.filter((item) => item.status === '进行中').length,
      reviewPending: list.filter((item) => !item.monthlyReview).length,
      areaStats,
      goals: Array.from(groupMap.values()),
      activeFocus: list
        .filter((item) => item.status === '进行中')
        .sort((a, b) => Number(b.progress || 0) - Number(a.progress || 0))
        .slice(0, 6),
      taskTotal: yearTasks.length,
      taskDone: yearTasks.filter((task) => task.status === '已完成').length
    }
  }

  // 无子任务时用 KR 进度；临时任务按完成状态推导
  function resolveTaskProgress(task: Task, kr?: Kr): number {
    if (kr) return clampProgress(kr.progress)
    return task.status === '已完成' ? 100 : 0
  }

  function getBoard(year = activeYear.value): BoardSnapshot {
    const krs = snapshot.value.items.filter((item) => item.year === year)
    const krMap = new Map(krs.map((item) => [item.id, item]))
    const today = todayISO()

    const boardTasks: TaskWithContext[] = snapshot.value.tasks
      .filter((task) => !task.krId || krMap.has(task.krId))
      .map((task) => {
        const kr = task.krId ? krMap.get(task.krId) : undefined
        return {
          ...task,
          displayStatus: task.status,
          progress: resolveTaskProgress(task, kr),
          area: kr?.area || '未关联',
          krName: kr?.name || '临时任务',
          goalId: kr?.goalId || '',
          krNo: kr?.krNo || ''
        }
      })

    return {
      year,
      areas: snapshot.value.areas.map((area) => area.name),
      projects: Array.from(new Set(boardTasks.map((task) => task.project).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'zh-CN')),
      krs,
      tasks: boardTasks,
      stats: {
        total: boardTasks.length,
        todo: boardTasks.filter((task) => task.status === '待开始').length,
        doing: boardTasks.filter((task) => task.status === '进行中').length,
        done: boardTasks.filter((task) => task.status === '已完成').length,
        cancelled: boardTasks.filter((task) => task.status === '已取消').length,
        overdue: boardTasks.filter((task) => isOverdue(task, today)).length
      },
      today
    }
  }

  function getKrTasks(krId: string): TaskWithContext[] {
    const kr = findKr(krId)
    return kr ? getBoard(kr.year).tasks.filter((task) => task.krId === krId) : []
  }

  function isActiveKr(kr: Kr): boolean {
    return kr.status !== '已完成' && kr.status !== '已取消'
  }

  function matchesCycleToday(task: Task, today: string): boolean {
    const rule = parseCycleRule(task.cycleRule)
    const date = new Date(`${today}T00:00:00`)
    if (Number.isNaN(date.getTime())) return false
    const weekday = date.getDay() || 7

    switch (rule.freq) {
      case 'daily':
        return true
      case 'weekdays':
        return rule.weekdays.length ? rule.weekdays.includes(weekday) : weekday <= 5
      case 'monthly':
        return date.getDate() === rule.day
      case 'weekly':
      case 'every_n_days':
        return false
    }
  }

  function getFocusTasks(today = todayISO()): TaskWithContext[] {
    const krMap = new Map(snapshot.value.items.map((item) => [item.id, item]))
    return snapshot.value.tasks
      .filter((task) => {
        if (task.status !== '待开始' && task.status !== '进行中') return false
        const dueDate = task.dueDate.slice(0, 10)
        if (dueDate && dueDate <= today) return true
        return task.type === '循环任务' && !dueDate && matchesCycleToday(task, today)
      })
      .map((task) => {
        const kr = task.krId ? krMap.get(task.krId) : undefined
        return {
          ...task,
          displayStatus: task.status,
          progress: resolveTaskProgress(task, kr),
          area: kr?.area || '未关联',
          krName: kr?.name || '临时任务',
          goalId: kr?.goalId || '',
          krNo: kr?.krNo || ''
        }
      })
      .sort((a, b) => (a.dueDate.slice(0, 10) || '9999').localeCompare(b.dueDate.slice(0, 10) || '9999'))
  }

  function getMonthEndReviewKrs(year = activeYear.value, date = new Date()): Kr[] {
    if (!isLastTwoDaysOfMonth(date)) return []
    return snapshot.value.items.filter((item) => item.year === year && isActiveKr(item) && !item.monthlyReview)
  }

  function getNextGoalKrs(year = activeYear.value, date = new Date()): Kr[] {
    if (!isLastTwoDaysOfMonth(date)) return []
    const month = date.getMonth() + 1
    return snapshot.value.items.filter((item) => {
      if (item.year !== year || !isActiveKr(item)) return false
      const review = snapshot.value.reviews.find(
        (entry) => entry.krId === item.id && entry.year === year && entry.month === month
      )
      return !review?.nextGoal.trim()
    })
  }

  function goalsForYear(year = activeYear.value): { goalId: string; goalName: string }[] {
    const map = new Map<string, { goalId: string; goalName: string }>()
    for (const item of snapshot.value.items.filter((entry) => entry.year === year)) {
      if (item.goalId && !map.has(item.goalId)) {
        map.set(item.goalId, { goalId: item.goalId, goalName: item.goalName })
      }
    }
    return Array.from(map.values())
  }

  function exportSnapshot(): OkrSnapshot {
    return clone(snapshot.value)
  }

  function importSnapshot(value: unknown): void {
    const parsed = normalizeSnapshot(value)
    if (!parsed) throw new Error('文件内容不是有效的 OKR 备份')
    snapshot.value = parsed
    activeYear.value = parsed.years.includes(parsed.defaultYear) ? parsed.defaultYear : Math.max(...parsed.years)
    persist()
  }

  function resetToSeed(): void {
    snapshot.value = normalizeSnapshot(seed) ?? clone(seed)
    activeYear.value = seed.years.includes(seed.defaultYear) ? seed.defaultYear : Math.max(...seed.years)
    persist()
  }

  function clearAll(): void {
    const areas = snapshot.value.areas
    snapshot.value = { ...emptySnapshot(activeYear.value), areas }
    persist()
  }

  return {
    STORAGE_KEY,
    activeYear,
    years,
    areas,
    items,
    tasks,
    reviews,
    setActiveYear,
    addArea,
    renameArea,
    updateArea,
    deleteArea,
    addKr,
    updateKr,
    deleteKr,
    setKrProgress,
    cycleKrStatus,
    toggleReviewFlag,
    addTask,
    updateTask,
    setTaskStatus,
    advanceTask,
    restoreTask,
    deleteTask,
    toggleChecklistItem,
    listReviews,
    reviewedCount,
    saveReview,
    deleteReview,
    syncKrProgress,
    getDashboard,
    getBoard,
    getKrTasks,
    getFocusTasks,
    getMonthEndReviewKrs,
    getNextGoalKrs,
    goalsForYear,
    exportSnapshot,
    importSnapshot,
    resetToSeed,
    clearAll
  }
})
