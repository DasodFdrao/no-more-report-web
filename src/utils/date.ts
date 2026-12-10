export function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function isOverdue(dueDate: string, status: string, today = todayISO()): boolean {
  return Boolean(dueDate && status !== '已完成' && status !== '已取消' && dueDate < today)
}

export function isLastTwoDaysOfMonth(date = new Date()): boolean {
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  return date.getDate() >= lastDay - 1
}

export function isLastDayOfMonth(date: Date): boolean {
  return date.getDate() === new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
}

export function weekdayOf(date: Date): number {
  return date.getDay() || 7
}

// 年份可选范围：[已有年份最小值（无则当前年）, 当前年 + 1]
export function krYearOptions(years: number[], now = new Date().getFullYear()): number[] {
  const start = years.length ? Math.min(...years, now) : now
  const end = now + 1
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i)
}
