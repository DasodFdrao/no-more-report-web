// 校验枚举值与 i18n 文案的映射，避免界面直接显示键名（如 status.未开始）。
import { describe, expect, it } from 'vitest'
import zhCN from '@/i18n/zh-CN'
import { STATUS_KEYS } from '@/i18n/labels'
import { KR_STATUSES, TASK_STATUSES, TASK_TYPES } from '@/types'

describe('状态文案映射', () => {
  it('所有状态枚举值都映射到存在的 status 文案键', () => {
    for (const value of [...TASK_STATUSES, ...KR_STATUSES]) {
      const key = STATUS_KEYS[value]
      expect(key, `${value} 缺少文案映射`).toBeTruthy()
      expect(zhCN.status).toHaveProperty(key.split('.')[1])
    }
  })

  it('状态值为中文且不出现 KR 缩写', () => {
    for (const value of [...TASK_STATUSES, ...KR_STATUSES]) {
      expect(value).toMatch(/^[\u4e00-\u9fa5]+$/)
      expect(value).not.toContain('KR')
    }
  })

  it('任务类型仅有专项任务与循环任务两类', () => {
    expect(TASK_TYPES).toEqual(['专项任务', '循环任务'])
    expect(zhCN.taskType).toMatchObject({ special: '专项任务', recurring: '循环任务' })
  })
})
