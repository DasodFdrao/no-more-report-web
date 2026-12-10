// 旧数据把项目写在标题前缀里，迁移时拆成独立字段
export function extractProject(title: string): { title: string; project: string } {
  const source = title || ''
  const match = /^【([^】]+)】\s*/.exec(source)
  if (!match) return { title: source, project: '' }
  return { title: source.slice(match[0].length).trim(), project: match[1].trim() }
}

// 项目代号固定为三个大写字母，用于任务编号前缀
export function normalizeProjectCode(value: string): string {
  return String(value || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3)
}
