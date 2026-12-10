import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { aliases, mdi } from 'vuetify/iconsets/mdi'
import { zhHans } from 'vuetify/locale'

export default createVuetify({
  components,
  directives,
  locale: {
    locale: 'zh-Hans',
    messages: { 'zh-Hans': zhHans }
  },
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: { mdi }
  },
  theme: {
    defaultTheme: 'light',
    themes: {
      light: {
        dark: false,
        colors: {
          primary: '#4f46e5',
          secondary: '#7c3aed',
          success: '#059669',
          warning: '#ea580c',
          error: '#dc2626',
          info: '#0284c7',
          surface: '#ffffff',
          background: '#f4f5fa'
        }
      }
    }
  }
})
