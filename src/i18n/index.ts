import { createI18n } from 'vue-i18n'
import zhCN from './zh-CN'

// 目前只提供中文；后续新增语言时，在 messages 中加对应语言包即可。
export const i18n = createI18n({
  legacy: false,
  locale: 'zh-CN',
  fallbackLocale: 'zh-CN',
  messages: { 'zh-CN': zhCN }
})

export default i18n
