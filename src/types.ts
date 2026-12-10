export interface Area {
  id: string
  name: string
  icon: string
  color: string
}

// 卡片右上角三点菜单的一项；visible 为 false 时不渲染
export interface CardMenuItem {
  title: string
  icon: string
  action: () => void
  color?: string
  visible?: boolean
}

// 新增领域时按现有数量依次分配，之后可在数据管理页更换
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
  'mdi-airplane'
] as const

export const AREA_COLOR_POOL = [
  '#4f46e5',
  '#059669',
  '#ea580c',
  '#db2777',
  '#0891b2',
  '#7c3aed',
  '#ca8a04',
  '#dc2626'
] as const

export const DEFAULT_AREAS: Area[] = [
  { id: 'area-work', name: '事业', icon: AREA_ICON_POOL[0], color: AREA_COLOR_POOL[0] },
  { id: 'area-health', name: '健康', icon: AREA_ICON_POOL[1], color: AREA_COLOR_POOL[1] },
  { id: 'area-parenting', name: '育儿', icon: AREA_ICON_POOL[2], color: AREA_COLOR_POOL[2] },
  { id: 'area-life', name: '生活', icon: AREA_ICON_POOL[3], color: AREA_COLOR_POOL[3] }
]

export const KR_STATUSES = ['未开始', '进行中', '已完成', '已取消'] as const
export const TASK_STATUSES = ['待开始', '进行中', '已完成', '已取消'] as const
export const TASK_TYPES = ['专项任务', '循环任务'] as const
export const PRIORITIES = ['🌟', '🌟🌟', '🌟🌟🌟', '🌟🌟🌟🌟', '🌟🌟🌟🌟🌟'] as const

export type KrStatus = (typeof KR_STATUSES)[number]
export type TaskStatus = (typeof TASK_STATUSES)[number]
export type TaskType = (typeof TASK_TYPES)[number]
export type CycleFreq = 'daily' | 'weekly' | 'weekdays' | 'monthly' | 'every_n_days'

export interface CycleRule {
  freq: CycleFreq
  weekdays: number[]
  day: number
  interval: number
  time: string
}

export interface ChecklistItem {
  text: string
  done: boolean
}

export interface Kr {
  id: string
  year: number
  name: string
  area: string
  goalId: string
  goalName: string
  krNo: string
  status: KrStatus
  progress: number
  monthlyReview: boolean
}

export interface Task {
  id: string
  no?: string
  title: string
  project: string
  projectCode: string
  krId: string
  status: TaskStatus
  priority: string
  dueDate: string
  doneDate: string
  note: string
  type: TaskType
  cycleRule: string
  checklist: ChecklistItem[]
  lastCompletedAt?: string
}

export interface Review {
  id: string
  year: number
  month: number
  krId: string
  goal: string
  result: string
  analysis: string
  nextGoal: string
}

export interface OkrSnapshot {
  schemaVersion: number
  defaultYear: number
  years: number[]
  areas: Area[]
  items: Kr[]
  tasks: Task[]
  reviews: Review[]
}

export interface AreaStat {
  area: string
  total: number
  done: number
  active: number
  progress: number
}

export interface GoalGroup {
  goalId: string
  goalName: string
  area: string
  count: number
  items: Kr[]
}

export interface DashboardSnapshot {
  year: number
  total: number
  overall: number
  done: number
  active: number
  reviewPending: number
  areaStats: AreaStat[]
  goals: GoalGroup[]
  activeFocus: Kr[]
  taskTotal: number
  taskDone: number
}

export interface TaskWithContext extends Task {
  displayStatus: TaskStatus
  progress: number
  area: string
  krName: string
  goalId: string
  krNo: string
}

export interface BoardSnapshot {
  year: number
  areas: string[]
  projects: string[]
  krs: Kr[]
  tasks: TaskWithContext[]
  stats: {
    total: number
    todo: number
    doing: number
    done: number
    cancelled: number
    overdue: number
  }
  today: string
}
