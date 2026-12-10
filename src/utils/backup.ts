// 备份导入的唯一解析入口：非法 JSON 与非法快照统一抛出同一提示，避免暴露解析异常（FIX-07）
export const IMPORT_FAILED_MESSAGE = '文件内容不是有效的备份'

export function parseBackup(text: string): unknown {
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new Error(IMPORT_FAILED_MESSAGE)
  }
}
