import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  { path: '/', redirect: '/focus' },
  {
    path: '/focus',
    name: 'focus',
    component: () => import('@/views/FocusView.vue'),
    meta: { title: '今日聚焦' }
  },
  {
    path: '/okr',
    name: 'okr',
    component: () => import('@/views/DashboardView.vue'),
    meta: { title: 'OKR一览' }
  },
  {
    path: '/task',
    name: 'task',
    component: () => import('@/views/TaskBoardView.vue'),
    meta: { title: '任务看板' }
  },
  {
    path: '/data',
    name: 'data',
    component: () => import('@/views/DataView.vue'),
    meta: { title: '数据管理' }
  },
  { path: '/:pathMatch(.*)*', redirect: '/focus' }
]

export default createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 })
})
