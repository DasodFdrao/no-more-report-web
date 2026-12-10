import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import seedJson from '@/data/seed.json'
import {
  AREA_COLOR_POOL,
  AREA_ICON_POOL,
  type AppSnapshot,
  type Area,
  type AreaStat,
  type BoardSnapshot,
  type ChecklistItem,
  type CycleRule,
  type DashboardSnapshot,
  type Goal,
  type GoalGroup,
  type KeyResult,
  type KrStatus,
  type Project,
  type Review,
  type Task,
  type TaskStatus,
  type TaskWithContext,
  type TaskType
} from '@/types'
import { isLastTwoDaysOfMonth, isOverdue, todayISO } from '@/utils/date'
import { defaultCycleRule, isValidCycleRule, matchesCycleToday } from '@/utils/cycle'
import { nextTaskCode, withProjectCode } from '@/utils/project'
import { isAreaLetter, isKrStatus, isProjectCode, isTaskStatus, isTaskType, validateName } from '@/utils/validation'

export const STORAGE_KEY = 'workbench:v1'
const DATA_VERSION = 1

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

function isArray(value: unknown): value is unknown[] {
  return Array.isArray(value)
}

// 快照有效性校验：唯一的数据边界（读取 localStorage、导入备份）执行，通过后内部信任数据合法。
function isValidSnapshot(value: unknown): value is AppSnapshot {
  if (!value || typeof value !== 'object') return false
  const raw = value as Partial<AppSnapshot>
  if (!isArray(raw.areas) || !isArray(raw.goals) || !isArray(raw.projects)
    || !isArray(raw.keyResults) || !isArray(raw.tasks) || !isArray(raw.years)) return false
  // 数据格式版本与默认年份边界：defaultYear 必须存在于 years（data-model-persistence 规格）
  if (raw.dataVersion !== DATA_VERSION) return false
  if (typeof raw.defaultYear !== 'number' || !Number.isInteger(raw.defaultYear)) return false
  if (!raw.years.every((year) => typeof year === 'number') || !raw.years.includes(raw.defaultYear)) return false

  const areaIds = new Set(raw.areas.map((item) => item?.id))
  const areaLetters = new Set<string>()
  for (const area of raw.areas) {
    if (!area || typeof area.id !== 'string' || !isAreaLetter(area.letter)) return false
    if (areaLetters.has(area.letter)) return false
    areaLetters.add(area.letter)
  }
  const goalIds = new Set(raw.goals.map((item) => item?.id))
  const krIds = new Set(raw.keyResults.map((item) => item?.id))
  const projectIds = new Set(raw.projects.map((item) => item?.id))

  for (const goal of raw.goals) {
    if (!goal || typeof goal.id !== 'string' || !areaIds.has(goal.areaId)) return false
  }
  for (const kr of raw.keyResults) {
    if (!kr || typeof kr.id !== 'string' || !goalIds.has(kr.goalId)) return false
    if (!isKrStatus(kr.status)) return false
    if (!isArray(kr.reviews)) return false
    const months = new Set<string>()
    for (const review of kr.reviews) {
      if (!review || !Number.isInteger(review.year) || !Number.isInteger(review.month)) return false
      const key = `${review.year}-${review.month}`
      if (months.has(key)) return false
      months.add(key)
    }
  }
  for (const task of raw.tasks) {
    if (!task || typeof task.id !== 'string') return false
    if (!isTaskStatus(task.status) || !isTaskType(task.type)) return false
    if (task.krId && !krIds.has(task.krId)) return false
    if (task.projectId && !projectIds.has(task.projectId)) return false
    if (task.type === '循环任务' && !isValidCycleRule(task.cycleRule)) return false
    if (!isArray(task.checklist)) return false
  }
  return true
}

function emptySnapshot(year: number): AppSnapshot {
  return {
    dataVersion: DATA_VERSION,
    defaultYear: year,
    years: [year],
    areas: [],
    goals: [],
    projects: [],
    keyResults: [],
    tasks: []
  }
}

// 内置示例按运行年份平移，避免 defaultYear / years 写死在 seed.json 中（FIX-13）
function loadSeed(): AppSnapshot {
  const seed = clone(seedJson as unknown as AppSnapshot)
  const currentYear = new Date().getFullYear()
  if (seed.defaultYear === currentYear) return seed
  const diff = currentYear - seed.defaultYear
  seed.defaultYear = currentYear
  seed.years = seed.years.map((year) => year + diff)
  for (const goal of seed.goals) goal.year += diff
  for (const kr of seed.keyResults) {
    kr.year += diff
    for (const review of kr.reviews) review.year += diff
  }
  for (const task of seed.tasks) {
    const [year, month, day] = task.startDate.split('-')
    if (year) task.startDate = `${Number(year) + diff}-${month}-${day}`
  }
  return seed
}

// monthlyReview 表示当前自然月是否已复盘，与正在查看的月份无关（monthly-review 规格）
function currentMonthReviewed(kr: KeyResult, date = new Date()): boolean {
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  return kr.reviews.some((review) => review.year === year && review.month === month && Boolean(review.result.trim()))
}

function refreshMonthlyReview(data: AppSnapshot, date = new Date()): void {
  for (const kr of data.keyResults) kr.monthlyReview = currentMonthReviewed(kr, date)
}

function readSnapshot(): AppSnapshot {
  if (typeof localStorage === 'undefined') return loadSeed()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return loadSeed()
    const parsed: unknown = JSON.parse(raw)
    if (isValidSnapshot(parsed)) {
      refreshMonthlyReview(parsed)
      return parsed
    }
    console.warn('本地数据无效，已使用空快照启动。')
    return emptySnapshot(new Date().getFullYear())
  } catch (error) {
    console.warn('本地数据读取失败，已使用空快照启动。', error)
    return emptySnapshot(new Date().getFullYear())
  }
}

function nextSeq(codes: string[], pattern: RegExp): number {
  return codes.reduce((max, code) => {
    const match = pattern.exec(code)
    return match ? Math.max(max, Number(match[1])) : max
  }, 0) + 1
}

export interface ReviewInput {
  year: number
  month: number
  goal: string
  result: string
  analysis: string
  progress: number
}

// 批量保存按月份升序，当前自然月置后，使最终进度口径与单月保存一致
export function orderReviewSaves(items: ReviewInput[], now = new Date()): ReviewInput[] {
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1
  return items.slice().sort((a, b) => {
    const ac = a.year === currentYear && a.month === currentMonth ? 1 : 0
    const bc = b.year === currentYear && b.month === currentMonth ? 1 : 0
    return ac - bc || a.year - b.year || a.month - b.month
  })
}

export const useOkrStore = defineStore('workbench', () => {
  const snapshot = ref<AppSnapshot>(readSnapshot())
  const activeYear = ref(
    snapshot.value.years.includes(snapshot.value.defaultYear)
      ? snapshot.value.defaultYear
      : Math.max(...snapshot.value.years, new Date().getFullYear())
  )

  const years = computed(() => snapshot.value.years.slice().sort((a, b) => a - b))
  const areas = computed(() => snapshot.value.areas)
  const goals = computed(() => snapshot.value.goals)
  const projects = computed(() => snapshot.value.projects)
  const keyResults = computed(() => snapshot.value.keyResults)
  const tasks = computed(() => snapshot.value.tasks)

  function persist(): void {
    if (typeof localStorage === 'undefined') return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot.value))
    } catch (error) {
      console.warn('本地数据保存失败。', error)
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
    return snapshot.value.areas.find((item) => item.id === id)
  }

  function findGoal(id: string): Goal | undefined {
    return snapshot.value.goals.find((item) => item.id === id)
  }

  function findProject(id: string): Project | undefined {
    return snapshot.value.projects.find((item) => item.id === id)
  }

  function findKeyResult(id: string): KeyResult | undefined {
    return snapshot.value.keyResults.find((item) => item.id === id)
  }

  function findTask(id: string): Task | undefined {
    return snapshot.value.tasks.find((item) => item.id === id)
  }

  // 领域代号变更时，每个目标保留原序号只替换字母（area-management「序号不变」）
  function recalcCodesForAreas(areaIds: string[]): void {
    const targets = areaIds.includes('*')
      ? snapshot.value.goals
      : snapshot.value.goals.filter((goal) => areaIds.includes(goal.areaId))
    for (const goal of targets) {
      const area = findArea(goal.areaId)
      if (!area) continue
      const match = /^O-[A-Z](\d+)$/.exec(goal.code)
      if (!match) continue
      goal.code = `O-${area.letter}${match[1]}`
      recalcKrCodes(goal.id)
    }
  }

  // 目标编号或目标归属变更时，关键结果只替换目标编号前缀，原序号保持不变
  function recalcKrCodes(goalId: string): void {
    const goal = findGoal(goalId)
    if (!goal) return
    for (const kr of snapshot.value.keyResults.filter((item) => item.goalId === goalId)) {
      kr.code = kr.code.replace(/^O-[A-Z]\d+/, goal.code)
    }
  }

  function addArea(values: { name: string; letter: string; icon: string; color: string }): Area {
    const name = String(values.name ?? '').trim()
    if (!name) throw new Error('领域名称不能为空')
    if (snapshot.value.areas.some((item) => item.name === name)) throw new Error('领域名称已存在')
    if (!isAreaLetter(values.letter)) throw new Error('请选择 A–Z 的编号代号')
    if (snapshot.value.areas.some((item) => item.letter === values.letter)) throw new Error('编号代号已存在')
    const area: Area = {
      id: uid('area'),
      name,
      letter: values.letter,
      icon: values.icon || AREA_ICON_POOL[0],
      color: values.color || AREA_COLOR_POOL[0]
    }
    snapshot.value.areas.push(area)
    persist()
    return area
  }

  function updateArea(id: string, values: Partial<Pick<Area, 'name' | 'letter' | 'icon' | 'color'>>): void {
    const area = findArea(id)
    if (!area) return
    if (values.name !== undefined) {
      const name = String(values.name).trim()
      // 重命名为空时忽略操作、保持原名；仅重名时抛错（area-management 规格）
      if (name) {
        if (snapshot.value.areas.some((item) => item.id !== id && item.name === name)) throw new Error('领域名称已存在')
        area.name = name
      }
    }
    if (values.letter !== undefined && values.letter !== area.letter) {
      if (!isAreaLetter(values.letter)) throw new Error('请选择 A–Z 的编号代号')
      if (snapshot.value.areas.some((item) => item.id !== id && item.letter === values.letter)) throw new Error('编号代号已存在')
      area.letter = values.letter
      recalcCodesForAreas([id])
    }
    if (values.icon !== undefined) area.icon = values.icon
    if (values.color !== undefined) area.color = values.color
    persist()
  }

  function deleteArea(id: string): void {
    if (snapshot.value.goals.some((goal) => goal.areaId === id)) {
      throw new Error('仍有目标使用该领域，请先将目标转移到其他领域')
    }
    snapshot.value.areas = snapshot.value.areas.filter((item) => item.id !== id)
    persist()
  }

  function nextGoalCode(year: number, areaId: string): string {
    const area = findArea(areaId)
    if (!area) throw new Error('请选择领域')
    const seq = nextSeq(
      snapshot.value.goals.filter((goal) => goal.year === year && goal.areaId === areaId).map((goal) => goal.code),
      new RegExp(`^O-${area.letter}(\\d+)$`)
    )
    return `O-${area.letter}${seq}`
  }

  function addGoal(values: { year: number; areaId: string; name: string }): Goal {
    const error = validateName(values.name)
    if (error) throw new Error(error)
    if (!findArea(values.areaId)) throw new Error('请选择领域')
    const goal: Goal = {
      id: uid('goal'),
      year: Number(values.year) || activeYear.value,
      areaId: values.areaId,
      code: nextGoalCode(values.year, values.areaId),
      name: String(values.name).trim()
    }
    snapshot.value.goals.push(goal)
    ensureYear(goal.year)
    persist()
    return goal
  }

  function updateGoal(id: string, values: Partial<Pick<Goal, 'name' | 'areaId'>>): void {
    const goal = findGoal(id)
    if (!goal) return
    if (values.name !== undefined) {
      const error = validateName(values.name)
      if (error) throw new Error(error)
      goal.name = String(values.name).trim()
    }
    if (values.areaId !== undefined && values.areaId !== goal.areaId) {
      if (!findArea(values.areaId)) throw new Error('请选择领域')
      goal.areaId = values.areaId
      goal.code = nextGoalCode(goal.year, goal.areaId)
      recalcKrCodes(goal.id)
    }
    persist()
  }

  function deleteGoal(id: string): void {
    const krIds = new Set(snapshot.value.keyResults.filter((kr) => kr.goalId === id).map((kr) => kr.id))
    snapshot.value.keyResults = snapshot.value.keyResults.filter((kr) => kr.goalId !== id)
    for (const task of snapshot.value.tasks) {
      if (task.krId && krIds.has(task.krId)) task.krId = ''
    }
    snapshot.value.goals = snapshot.value.goals.filter((goal) => goal.id !== id)
    persist()
  }

  function addProject(values: { name: string; code: string }): Project {
    const error = validateName(values.name)
    if (error) throw new Error(error)
    const name = String(values.name).trim()
    if (snapshot.value.projects.some((item) => item.name === name)) throw new Error('项目名称已存在')
    const code = String(values.code ?? '')
    if (!isProjectCode(code)) throw new Error('项目代号需为 2–3 位大写字母')
    if (snapshot.value.projects.some((item) => item.code === code)) throw new Error('项目代号已存在')
    const project: Project = { id: uid('project'), name, code }
    snapshot.value.projects.push(project)
    persist()
    return project
  }

  function updateProject(id: string, values: Partial<Pick<Project, 'name' | 'code'>>): void {
    const project = findProject(id)
    if (!project) return
    if (values.name !== undefined) {
      const error = validateName(values.name)
      if (error) throw new Error(error)
      const name = String(values.name).trim()
      if (snapshot.value.projects.some((item) => item.id !== id && item.name === name)) throw new Error('项目名称已存在')
      project.name = name
    }
    if (values.code !== undefined && values.code !== project.code) {
      const code = String(values.code)
      if (!isProjectCode(code)) throw new Error('项目代号需为 2–3 位大写字母')
      if (snapshot.value.projects.some((item) => item.id !== id && item.code === code)) throw new Error('项目代号已存在')
      project.code = code
      for (const task of snapshot.value.tasks) {
        if (task.projectId === id) task.code = withProjectCode(task.code, code)
      }
    }
    persist()
  }

  function deleteProject(id: string): void {
    if (snapshot.value.tasks.some((task) => task.projectId === id)) {
      throw new Error('仍有任务关联该项目，请先将任务转移到其他项目')
    }
    snapshot.value.projects = snapshot.value.projects.filter((item) => item.id !== id)
    persist()
  }

  // 关键结果编号预览：与 addKeyResult 共用「最大序号 + 1」，避免删号后预览占用已用编号
  function nextKrCode(goalId: string): string {
    const goal = findGoal(goalId)
    if (!goal) return ''
    const seq = nextSeq(
      snapshot.value.keyResults.filter((kr) => kr.goalId === goal.id).map((kr) => kr.code),
      new RegExp(`^${goal.code}-KR(\\d+)$`)
    )
    return `${goal.code}-KR${seq}`
  }

  function addKeyResult(values: { year: number; name: string; goalId: string; status?: KrStatus }): KeyResult {
    const error = validateName(values.name)
    if (error) throw new Error(error)
    const goal = findGoal(values.goalId)
    if (!goal) throw new Error('请选择目标')
    const seq = nextSeq(
      snapshot.value.keyResults.filter((kr) => kr.goalId === goal.id).map((kr) => kr.code),
      new RegExp(`^${goal.code}-KR(\\d+)$`)
    )
    const kr: KeyResult = {
      id: uid('kr'),
      year: Number(values.year) || activeYear.value,
      name: String(values.name).trim(),
      goalId: goal.id,
      code: `${goal.code}-KR${seq}`,
      status: values.status || '未开始',
      progress: 0,
      monthlyReview: false,
      reviews: []
    }
    snapshot.value.keyResults.push(kr)
    ensureYear(kr.year)
    persist()
    return kr
  }

  function updateKeyResult(id: string, values: Partial<Pick<KeyResult, 'name' | 'year' | 'goalId' | 'status'>>): void {
    const kr = findKeyResult(id)
    if (!kr) return
    if (values.name !== undefined) {
      const error = validateName(values.name)
      if (error) throw new Error(error)
      kr.name = String(values.name).trim()
    }
    if (values.year !== undefined) {
      kr.year = Number(values.year) || kr.year
      ensureYear(kr.year)
    }
    if (values.status !== undefined) kr.status = values.status
    if (values.goalId !== undefined && values.goalId !== kr.goalId) {
      const goal = findGoal(values.goalId)
      if (!goal) throw new Error('请选择目标')
      // 移动目标取新目标下最大序号 + 1，不重排其他关键结果（FIX-02）
      kr.code = nextKrCode(goal.id)
      kr.goalId = goal.id
    }
    persist()
  }

  function deleteKeyResult(id: string): void {
    snapshot.value.keyResults = snapshot.value.keyResults.filter((kr) => kr.id !== id)
    for (const task of snapshot.value.tasks) {
      if (task.krId === id) task.krId = ''
    }
    persist()
  }

  function listReviews(krId: string, year: number): Review[] {
    const kr = findKeyResult(krId)
    if (!kr) return []
    return kr.reviews.filter((review) => review.year === year).sort((a, b) => a.month - b.month)
  }

  function reviewedCount(krId: string, year: number): number {
    return listReviews(krId, year).filter((review) => Boolean(review.result.trim())).length
  }

  function saveReview(values: {
    keyResultId: string; year: number; month: number
    goal: string; result: string; analysis: string; progress: number
  }): void {
    const kr = findKeyResult(values.keyResultId)
    if (!kr) return
    const existing = kr.reviews.find((review) => review.year === values.year && review.month === values.month)
    const progress = clampProgress(values.progress)
    const patch = {
      goal: values.goal || '',
      result: values.result || '',
      analysis: values.analysis || '',
      progress
    }
    if (existing) {
      Object.assign(existing, patch)
    } else {
      kr.reviews.push({ id: uid('review'), year: values.year, month: values.month, ...patch })
      kr.reviews.sort((a, b) => a.year - b.year || a.month - b.month)
    }
    // 复盘是关键结果进度的唯一修改入口；标记一律按当前自然月判定（FIX-04）
    kr.progress = progress
    kr.monthlyReview = currentMonthReviewed(kr)
    ensureYear(values.year)
    persist()
  }

  function saveReviews(keyResultId: string, items: ReviewInput[]): void {
    for (const item of orderReviewSaves(items)) {
      saveReview({ keyResultId, ...item })
    }
  }

  function defaultReviewProgress(krId: string, year: number, month: number): number {
    const kr = findKeyResult(krId)
    if (!kr) return 0
    const current = kr.reviews.find((review) => review.year === year && review.month === month)
    if (current) return current.progress
    const previousMonth = month === 1 ? 12 : month - 1
    const previousYear = month === 1 ? year - 1 : year
    const previous = kr.reviews.find((review) => review.year === previousYear && review.month === previousMonth)
    return previous ? previous.progress : kr.progress
  }

  function deleteReview(krId: string, reviewId: string): void {
    const kr = findKeyResult(krId)
    if (!kr) return
    kr.reviews = kr.reviews.filter((review) => review.id !== reviewId)
    // 删除复盘后不留孤儿状态：进度回滚到最近一次剩余复盘，标记按当前自然月重算（FIX-04）
    const latest = kr.reviews.slice().sort((a, b) => b.year - a.year || b.month - a.month)[0]
    kr.progress = latest ? latest.progress : 0
    kr.monthlyReview = currentMonthReviewed(kr)
    persist()
  }

  function addTask(values: {
    title: string; type?: TaskType; projectId?: string; krId?: string
    status?: TaskStatus; progress?: number; priority?: string; dueDate?: string; startDate?: string
    note?: string; cycleRule?: CycleRule | null; checklist?: ChecklistItem[]
  }): Task {
    const title = String(values.title ?? '').trim()
    if (!title) throw new Error('请填写任务名称')
    const type: TaskType = isTaskType(values.type) ? values.type : '专项任务'
    const status: TaskStatus = values.status || '未开始'
    const checklist = type === '专项任务' ? (values.checklist || []).filter((item) => item?.text?.trim()) : []
    const cycleRule = type === '循环任务' ? (values.cycleRule || defaultCycleRule()) : null
    const recurring = type === '循环任务'
    const cycleDone = recurring && status === '已完成'
    const progress = recurring
      ? 0
      : checklist.length
        ? Math.round((checklist.filter((item) => item.done).length / checklist.length) * 100)
        : clampProgress(values.progress)
    const task: Task = {
      id: uid('task'),
      code: nextTaskCode(snapshot.value.tasks, snapshot.value.projects, values.projectId || ''),
      title,
      projectId: values.projectId || '',
      krId: values.krId || '',
      status: cycleDone ? '未开始' : status,
      progress,
      priority: values.priority || '🌟🌟🌟',
      // 起算日仅循环任务使用（兼容旧调用方以 dueDate 传入起算日）；dueDate 仅专项任务使用
      startDate: recurring ? (values.startDate || values.dueDate || todayISO()) : '',
      dueDate: recurring ? '' : (values.dueDate || ''),
      doneDate: !recurring && status === '已完成' ? todayISO() : '',
      note: values.note || '',
      type,
      cycleRule,
      checklist,
      lastCompletedAt: cycleDone ? todayISO() : ''
    }
    snapshot.value.tasks.push(task)
    persist()
    return task
  }

  function updateTask(id: string, values: Partial<Task>): void {
    const task = findTask(id)
    if (!task) return
    const originalProjectId = task.projectId
    const originalType = task.type
    const originalStatus = task.status
    Object.assign(task, values)
    task.title = String(task.title ?? '').trim() || task.title
    if (values.projectId !== undefined && values.projectId !== originalProjectId) {
      // 切换项目后按新前缀下现有最大序号 + 1 重新分配（task-management 规格）
      const others = snapshot.value.tasks.filter((item) => item.id !== task.id)
      task.code = nextTaskCode(others, snapshot.value.projects, values.projectId)
    }
    // 仅从非已完成变为已完成时写当天；已完成 → 已完成保持原完成日（FIX-03）
    if (values.status !== undefined) {
      if (task.status === '已完成' && originalStatus !== '已完成') task.doneDate = todayISO()
      else if (task.status !== '已完成') task.doneDate = ''
    }
    // 含清单的专项任务进度一律由勾选比例推导，保证导出的 progress 与界面一致（P2-18）
    if (task.type === '专项任务' && task.checklist.length) {
      task.progress = Math.round((task.checklist.filter((item) => item.done).length / task.checklist.length) * 100)
    }
    if (values.type !== undefined && values.type !== originalType) {
      if (values.type !== '专项任务') {
        task.checklist = []
        task.progress = 0
      }
      if (values.type !== '循环任务') {
        task.cycleRule = null
        task.lastCompletedAt = ''
        task.startDate = ''
      }
    }
    // 循环任务：起算日落到 startDate，dueDate 恒为空；切换类型时清空对方专属字段
    if (task.type === '循环任务') {
      if (!task.cycleRule) task.cycleRule = defaultCycleRule()
      if (!task.startDate) task.startDate = todayISO()
      task.dueDate = ''
      task.progress = 0
      // 弹窗/新增把循环任务设为已完成时同样按循环完成处理（FIX-01）
      if (task.status === '已完成') {
        task.status = '未开始'
        task.doneDate = ''
        task.lastCompletedAt = todayISO()
      }
    } else {
      task.cycleRule = null
      task.startDate = ''
    }
    persist()
  }

  function completeCycleTask(id: string): void {
    const task = findTask(id)
    if (!task || task.type !== '循环任务' || !task.cycleRule) return
    // 循环任务不落库 dueDate；完成只刷新最近完成日，下次到期由起算日 + 周期规则推算，
    // 因此不会出现「刷新后到期日落在过去、需连续勾选多次」的问题（P0-2）。
    task.status = '未开始'
    task.doneDate = ''
    task.lastCompletedAt = todayISO()
    persist()
  }

  function setTaskStatus(id: string, status: TaskStatus): void {
    const task = findTask(id)
    if (!task) return
    if (task.type === '循环任务' && status === '已完成') {
      completeCycleTask(id)
      return
    }
    updateTask(id, { status })
  }

  function advanceTask(id: string): void {
    const task = findTask(id)
    if (!task) return
    if (task.status === '未开始') updateTask(id, { status: '进行中' })
    else if (task.status === '进行中') {
      if (task.type === '循环任务') completeCycleTask(id)
      else updateTask(id, { status: '已完成' })
    } else updateTask(id, { status: '未开始' })
  }

  function deleteTask(id: string): void {
    snapshot.value.tasks = snapshot.value.tasks.filter((task) => task.id !== id)
    persist()
  }

  function toggleChecklistItem(taskId: string, index: number, done: boolean): void {
    const task = findTask(taskId)
    if (!task?.checklist[index]) return
    task.checklist[index].done = done
    if (task.checklist.length) {
      task.progress = Math.round((task.checklist.filter((item) => item.done).length / task.checklist.length) * 100)
    }
    persist()
  }

  function contextOf(task: Task): TaskWithContext {
    const kr = task.krId ? findKeyResult(task.krId) : undefined
    const goal = kr ? findGoal(kr.goalId) : undefined
    const area = goal ? findArea(goal.areaId) : undefined
    const project = task.projectId ? findProject(task.projectId) : undefined
    const checklistDone = task.checklist.filter((item) => item.done).length
    const checklistTotal = task.checklist.length
    return {
      ...task,
      displayStatus: task.status,
      areaId: area?.id || '',
      area: area?.name || '未关联',
      krName: kr?.name || '',
      krCode: kr?.code || '',
      goalId: kr?.goalId || '',
      projectName: project?.name || '',
      projectCode: project?.code || '',
      checklistDone,
      checklistTotal,
      displayProgress: task.type === '循环任务'
        ? 0
        : checklistTotal ? Math.round((checklistDone / checklistTotal) * 100) : task.progress
    }
  }

  function getBoard(year = activeYear.value): BoardSnapshot {
    const yearKrIds = new Set(snapshot.value.keyResults.filter((kr) => kr.year === year).map((kr) => kr.id))
    const today = todayISO()
    // 看板范围（task-board 规格）：未关联关键结果的专项任务 + 关联当年关键结果的任务。
    // 未关联关键结果的循环任务只在今日聚焦维护，不进入看板。
    const boardTasks = snapshot.value.tasks
      .filter((task) => (task.type === '专项任务' && !task.krId) || (!!task.krId && yearKrIds.has(task.krId)))
      .map((task) => contextOf(task))
    return {
      year,
      areas: snapshot.value.areas,
      projects: snapshot.value.projects.slice().sort((a, b) => a.code.localeCompare(b.code)),
      keyResults: snapshot.value.keyResults.filter((kr) => kr.year === year),
      tasks: boardTasks,
      stats: {
        total: boardTasks.length,
        todo: boardTasks.filter((task) => task.status === '未开始').length,
        doing: boardTasks.filter((task) => task.status === '进行中').length,
        done: boardTasks.filter((task) => task.status === '已完成').length,
        cancelled: boardTasks.filter((task) => task.status === '已取消').length,
        overdue: boardTasks.filter((task) => isOverdue(task.dueDate, task.status, today)).length
      },
      today
    }
  }

  function getKrTasks(krId: string): TaskWithContext[] {
    const kr = findKeyResult(krId)
    if (!kr) return []
    return getBoard(kr.year).tasks.filter((task) => task.krId === krId)
  }

  function getDashboard(year = activeYear.value): DashboardSnapshot {
    const list = snapshot.value.keyResults.filter((kr) => kr.year === year)
    const areaStats: AreaStat[] = snapshot.value.areas.map((area) => {
      const areaGoalIds = new Set(snapshot.value.goals.filter((goal) => goal.year === year && goal.areaId === area.id).map((goal) => goal.id))
      const krs = list.filter((kr) => areaGoalIds.has(kr.goalId))
      return {
        areaId: area.id,
        area: area.name,
        letter: area.letter,
        color: area.color,
        total: krs.length,
        done: krs.filter((kr) => kr.status === '已完成').length
      }
    })
    const goalGroups: GoalGroup[] = snapshot.value.goals
      .filter((goal) => goal.year === year && list.some((kr) => kr.goalId === goal.id))
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((goal) => {
        const area = findArea(goal.areaId)
        return {
          goalId: goal.id,
          goalCode: goal.code,
          goalName: goal.name,
          areaId: goal.areaId,
          area: area?.name || '',
          color: area?.color || '#64748b',
          keyResults: list.filter((kr) => kr.goalId === goal.id)
        }
      })
    const yearKrIds = new Set(list.map((kr) => kr.id))
    const yearTasks = snapshot.value.tasks.filter((task) => !task.krId || yearKrIds.has(task.krId))
    const krTaskStats: Record<string, { total: number; done: number }> = {}
    for (const kr of list) {
      const related = yearTasks.filter((task) => task.krId === kr.id)
      krTaskStats[kr.id] = { total: related.length, done: related.filter((task) => task.status === '已完成').length }
    }
    return {
      year,
      total: list.length,
      done: list.filter((kr) => kr.status === '已完成').length,
      active: list.filter((kr) => kr.status === '进行中').length,
      reviewPending: list.filter((kr) => !currentMonthReviewed(kr)).length,
      areaStats,
      goals: goalGroups,
      krTaskStats,
      taskTotal: yearTasks.length,
      taskDone: yearTasks.filter((task) => task.status === '已完成').length
    }
  }

  function goalsForYear(year = activeYear.value, areaId = ''): Goal[] {
    return snapshot.value.goals
      .filter((goal) => goal.year === year && (!areaId || goal.areaId === areaId))
      .sort((a, b) => a.code.localeCompare(b.code))
  }

  function getFocusTasks(today = todayISO()): TaskWithContext[] {
    return snapshot.value.tasks
      .filter((task) => {
        if (task.status !== '未开始' && task.status !== '进行中') return false
        if (task.type === '循环任务') {
          return !!task.cycleRule && matchesCycleToday(task.cycleRule, today, task.lastCompletedAt, task.startDate)
        }
        const dueDate = task.dueDate.slice(0, 10)
        return Boolean(dueDate && dueDate <= today)
      })
      .map((task) => contextOf(task))
      .sort((a, b) => {
        // 无到期日的任务排在最后，循环任务因此统一排在专项任务之后（daily-board 规格）
        const key = (task: TaskWithContext) => task.type === '循环任务'
          ? '9999'
          : (task.dueDate.slice(0, 10) || '9999')
        return key(a).localeCompare(key(b)) || a.code.localeCompare(b.code)
      })
  }

  function isActiveKr(kr: KeyResult): boolean {
    return kr.status !== '已完成' && kr.status !== '已取消'
  }

  function getMonthEndReviewKrs(year = activeYear.value, date = new Date()): KeyResult[] {
    if (!isLastTwoDaysOfMonth(date)) return []
    return snapshot.value.keyResults.filter((kr) => kr.year === year && isActiveKr(kr) && !currentMonthReviewed(kr, date))
  }

  // 下月目标直接看下月复盘记录的「当月目标」；12 月不再设定下月目标（次年 KR 会另行设定）
  function getNextGoalKrs(year = activeYear.value, date = new Date()): KeyResult[] {
    if (!isLastTwoDaysOfMonth(date) || date.getMonth() === 11) return []
    const month = date.getMonth() + 1
    return snapshot.value.keyResults.filter((kr) => {
      if (kr.year !== year || !isActiveKr(kr)) return false
      const nextReview = kr.reviews.find((item) => item.year === year && item.month === month + 1)
      return !nextReview?.goal.trim()
    })
  }

  function exportSnapshot(): AppSnapshot {
    return clone(snapshot.value)
  }

  function importSnapshot(value: unknown): void {
    if (!isValidSnapshot(value)) throw new Error('文件内容不是有效的备份')
    snapshot.value = clone(value)
    refreshMonthlyReview(snapshot.value)
    activeYear.value = snapshot.value.years.includes(snapshot.value.defaultYear)
      ? snapshot.value.defaultYear
      : Math.max(...snapshot.value.years)
    persist()
  }

  function resetToSeed(): void {
    snapshot.value = loadSeed()
    activeYear.value = snapshot.value.defaultYear
    persist()
  }

  function clearAll(): void {
    const { areas } = snapshot.value
    snapshot.value = { ...emptySnapshot(activeYear.value), areas }
    persist()
  }

  return {
    STORAGE_KEY,
    activeYear,
    years,
    areas,
    goals,
    projects,
    keyResults,
    tasks,
    setActiveYear,
    addArea,
    updateArea,
    deleteArea,
    addGoal,
    updateGoal,
    deleteGoal,
    nextGoalCode,
    addProject,
    updateProject,
    deleteProject,
    addKeyResult,
    nextKrCode,
    updateKeyResult,
    deleteKeyResult,
    listReviews,
    reviewedCount,
    saveReview,
    saveReviews,
    defaultReviewProgress,
    deleteReview,
    addTask,
    updateTask,
    setTaskStatus,
    advanceTask,
    deleteTask,
    completeCycleTask,
    toggleChecklistItem,
    getBoard,
    getKrTasks,
    getDashboard,
    goalsForYear,
    getFocusTasks,
    getMonthEndReviewKrs,
    getNextGoalKrs,
    findArea,
    findGoal,
    findProject,
    findKeyResult,
    findTask,
    exportSnapshot,
    importSnapshot,
    resetToSeed,
    clearAll
  }
})
