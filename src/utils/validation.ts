import { KR_STATUSES, TASK_STATUSES, TASK_TYPES, type KrStatus, type TaskStatus, type TaskType } from '@/types'

export function isKrStatus(value: unknown): value is KrStatus {
  return typeof value === 'string' && (KR_STATUSES as string[]).includes(value)
}

export function isTaskStatus(value: unknown): value is TaskStatus {
  return typeof value === 'string' && (TASK_STATUSES as string[]).includes(value)
}

export function isTaskType(value: unknown): value is TaskType {
  return typeof value === 'string' && (TASK_TYPES as string[]).includes(value)
}

// 名称校验：纯空白、不可见字符、换行制表符为非法；汉字按 2 字符宽计，最多 25 字。
export function validateName(value: string): string {
  const text = String(value ?? '')
  if (!text.trim()) return '请填写名称'
  if (/[\u200B-\u200D\uFEFF]/.test(text) || /[\r\n\t]/.test(text)) return '请规范填写'
  const width = Array.from(text).reduce((sum, char) => sum + (char.charCodeAt(0) > 127 ? 2 : 1), 0)
  if (width > 50) return '名称不能超过25个字'
  return ''
}

export function isProjectCode(value: string): boolean {
  return /^[A-Z]{2,3}$/.test(String(value ?? ''))
}

export function isAreaLetter(value: string): boolean {
  return /^[A-Z]$/.test(String(value ?? ''))
}
