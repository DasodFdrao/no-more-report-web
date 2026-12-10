import type { TaskWithContext } from '@/types'

export function isHighPriority(priority: string): boolean {
  return (priority.match(/🌟/g) || []).length >= 4
}

export function checklistStat(task: TaskWithContext): { done: number; total: number; percent: number } {
  const total = task.checklist.length
  const done = task.checklist.filter((item) => item.done).length
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 }
}
