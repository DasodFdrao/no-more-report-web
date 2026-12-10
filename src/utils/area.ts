import type { TaskWithContext } from '@/types'

export function isHighPriority(priority: string): boolean {
  return (priority.match(/🌟/g) || []).length >= 4
}

// 清单任务的完成比例由勾选数量推导，进度环按此填充；无清单时回退到手动进度。
export function checklistStat(task: TaskWithContext): { done: number; total: number; percent: number } {
  if (task.type !== '专项任务') return { done: 0, total: 0, percent: 0 }
  const total = task.checklist.length
  const done = task.checklist.filter((item) => item.done).length
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 }
}
