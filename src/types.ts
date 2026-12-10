// 实体类型与字段命名以 openspec/specs/data-model-persistence/spec.md 为唯一真源。

export type KrStatus = '未开始' | '进行中' | '已完成' | '已取消'
export type TaskStatus = '未开始' | '进行中' | '已完成' | '已取消'
export type TaskType = '专项任务' | '循环任务'
export type CycleFreq = 'daily' | 'weekly' | 'weekdays' | 'monthly' | 'every_n_days'

export const KR_STATUSES: KrStatus[] = ['未开始', '进行中', '已完成', '已取消']
export const TASK_STATUSES: TaskStatus[] = ['未开始', '进行中', '已完成', '已取消']
export const TASK_TYPES: TaskType[] = ['专项任务', '循环任务']
export const PRIORITIES = ['🌟', '🌟🌟', '🌟🌟🌟', '🌟🌟🌟🌟', '🌟🌟🌟🌟🌟'] as const
export type Priority = (typeof PRIORITIES)[number]

export interface Area {
  id: string
  name: string
  letter: string
  icon: string
  color: string
}

export interface Goal {
  id: string
  year: number
  areaId: string
  code: string
  name: string
}

export interface Project {
  id: string
  name: string
  code: string
}

export interface Review {
  id: string
  year: number
  month: number
  goal: string
  result: string
  analysis: string
  progress: number
}

export interface KeyResult {
  id: string
  year: number
  name: string
  goalId: string
  code: string
  status: KrStatus
  progress: number
  monthlyReview: boolean
  reviews: Review[]
}

export interface CycleRule {
  freq: CycleFreq
  weekdays: number[]
  days: number[]
  interval: number
  time: string
}

export interface ChecklistItem {
  text: string
  done: boolean
}

export interface Task {
  id: string
  code: string
  title: string
  projectId: string
  krId: string
  status: TaskStatus
  progress: number
  priority: string
  // 循环任务的起算日（周期推算基准）；专项任务的到期日仍在 dueDate
  startDate: string
  dueDate: string
  doneDate: string
  note: string
  type: TaskType
  cycleRule: CycleRule | null
  checklist: ChecklistItem[]
  lastCompletedAt: string
}

export interface AppSnapshot {
  dataVersion: number
  defaultYear: number
  years: number[]
  areas: Area[]
  goals: Goal[]
  projects: Project[]
  keyResults: KeyResult[]
  tasks: Task[]
}

export interface TaskWithContext extends Task {
  displayStatus: TaskStatus
  areaId: string
  area: string
  krName: string
  krCode: string
  goalId: string
  projectName: string
  projectCode: string
  checklistDone: number
  checklistTotal: number
  displayProgress: number
}

export interface AreaStat {
  areaId: string
  area: string
  letter: string
  color: string
  total: number
  done: number
}

export interface GoalGroup {
  goalId: string
  goalCode: string
  goalName: string
  areaId: string
  area: string
  color: string
  keyResults: KeyResult[]
}

export interface DashboardSnapshot {
  year: number
  total: number
  done: number
  active: number
  reviewPending: number
  areaStats: AreaStat[]
  goals: GoalGroup[]
  // 每条关键结果的关联任务统计：总数与已完成数（okr-board 规格）
  krTaskStats: Record<string, { total: number; done: number }>
  taskTotal: number
  taskDone: number
}

export interface BoardStats {
  total: number
  todo: number
  doing: number
  done: number
  cancelled: number
  overdue: number
}

export interface BoardSnapshot {
  year: number
  areas: Area[]
  projects: Project[]
  keyResults: KeyResult[]
  tasks: TaskWithContext[]
  stats: BoardStats
  today: string
}

// 图标池与颜色池固定 20 项，不允许自定义（area-management 规格）。
export const AREA_ICON_POOL = [
  'mdi-briefcase-outline',
  'mdi-heart-pulse',
  'mdi-baby-carriage',
  'mdi-home-outline',
  'mdi-book-open-variant',
  'mdi-laptop',
  'mdi-dumbbell',
  'mdi-sprout',
  'mdi-palette',
  'mdi-account-group',
  'mdi-cash',
  'mdi-airplane',
  'mdi-food',
  'mdi-cart-outline',
  'mdi-music',
  'mdi-gamepad-variant-outline',
  'mdi-car-outline',
  'mdi-camera-outline',
  'mdi-school',
  'mdi-timer-outline'
] as const

export const AREA_COLOR_POOL = [
  '#4f46e5',
  '#059669',
  '#ea580c',
  '#db2777',
  '#0891b2',
  '#7c3aed',
  '#ca8a04',
  '#dc2626',
  '#0d9488',
  '#16a34a',
  '#65a30d',
  '#0284c7',
  '#2563eb',
  '#9333ea',
  '#c026d3',
  '#e11d48',
  '#d97706',
  '#a16207',
  '#475569',
  '#9a3412'
] as const

export const AREA_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')
