import type { Task } from '@/types'

export function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function isOverdue(task: Task, today = todayISO()): boolean {
  return Boolean(task.dueDate && task.status !== '已完成' && task.status !== '已取消' && task.dueDate < today)
}

export function isLastTwoDaysOfMonth(date = new Date()): boolean {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  return date.getDate() >= lastDay - 1
}
