import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import vuetify from './plugins/vuetify'
import i18n from './i18n'
import './styles/main.css'

document.title = `${i18n.global.t('app.title')}（${i18n.global.t('app.localEdition')}）`

createApp(App).use(createPinia()).use(router).use(vuetify).use(i18n).mount('#app')
