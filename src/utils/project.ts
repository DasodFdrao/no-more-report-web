import type { Project, Task } from '@/types'
import { isProjectCode } from './validation'

export function findProjectByCode(projects: Project[], code: string): Project | undefined {
  return projects.find((project) => project.code === code)
}

// 按项目编号前缀分配下一个序号，补零至 3 位；无项目时使用 T- 前缀。
export function nextTaskCode(tasks: Task[], projects: Project[], projectId: string): string {
  const project = projects.find((item) => item.id === projectId)
  const prefix = project?.code && isProjectCode(project.code) ? project.code : 'T'
  const max = tasks.reduce((result, task) => {
    const match = new RegExp(`^${prefix}-(\\d+)$`).exec(task.code || '')
    return match ? Math.max(result, Number(match[1])) : result
  }, 0)
  return `${prefix}-${String(max + 1).padStart(3, '0')}`
}

// 项目代号变更时只替换前缀，保留原序号。
export function withProjectCode(code: string, newPrefix: string): string {
  const match = /^[A-Z]{2,3}-(\d+)$/.exec(code || '') || /^T-(\d+)$/.exec(code || '')
  const suffix = match?.[1] || '001'
  return `${newPrefix}-${suffix}`
}
