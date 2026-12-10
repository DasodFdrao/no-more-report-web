<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const drawerRail = ref(false)

const tabs = [
  { value: 'focus', title: 'nav.focus', icon: 'mdi-white-balance-sunny' },
  { value: 'task', title: 'nav.task', icon: 'mdi-checkbox-marked-circle-outline' },
  { value: 'okr', title: 'nav.okr', icon: 'mdi-target' },
  { value: 'data', title: 'nav.data', icon: 'mdi-database-cog-outline' }
]
const validTabs = tabs.map((tab) => tab.value)

const activeTab = computed(() => (validTabs.includes(String(route.name)) ? String(route.name) : 'focus'))

// 浏览器标签页显示当前页面中文标题
watch(
  () => route.meta.title,
  (title) => { document.title = title ? String(title) : t('app.title') },
  { immediate: true }
)

function goTab(value: unknown): void {
  const tab = String(value)
  if (validTabs.includes(tab)) router.push({ name: tab })
}
</script>

<template>
  <v-app>
    <v-app-bar app flat color="primary" density="comfortable">
      <v-app-bar-title class="font-weight-bold">
        {{ t('app.title') }}
        <span class="text-caption ml-2 opacity-80">{{ t('app.localEdition') }}</span>
      </v-app-bar-title>
      <v-spacer />
    </v-app-bar>

    <v-navigation-drawer
      app
      permanent
      :rail="drawerRail"
      rail-width="56"
      width="200"
      class="d-none d-md-flex"
    >
      <v-list nav>
        <v-list-item :title="t('nav.focus')" prepend-icon="mdi-white-balance-sunny" to="/focus" />
        <v-list-item :title="t('nav.task')" prepend-icon="mdi-checkbox-marked-circle-outline" to="/task" />
        <v-list-item :title="t('nav.okr')" prepend-icon="mdi-target" to="/okr" />
        <v-list-item :title="t('nav.data')" prepend-icon="mdi-database-cog-outline" to="/data" />
      </v-list>
      <template #append>
        <div class="d-flex align-center px-2 py-1" :class="drawerRail ? 'justify-center' : 'ga-1'">
          <div v-if="!drawerRail" class="text-caption text-medium-emphasis flex-grow-1">
            {{ t('app.drawerTip1') }}
            <br />
            {{ t('app.drawerTip2') }}
          </div>
          <v-btn
            size="x-small"
            variant="text"
            :icon="drawerRail ? 'mdi-chevron-right' : 'mdi-chevron-left'"
            :title="t(drawerRail ? 'app.expandDrawer' : 'app.collapseDrawer')"
            :aria-label="t(drawerRail ? 'app.expandDrawer' : 'app.collapseDrawer')"
            @click="drawerRail = !drawerRail"
          />
        </div>
      </template>
    </v-navigation-drawer>

    <v-main>
      <v-container fluid class="pa-0">
        <v-tabs :model-value="activeTab" color="primary" class="d-flex d-md-none" @update:model-value="goTab">
          <v-tab v-for="tab in tabs" :key="tab.value" :value="tab.value">{{ t(tab.title) }}</v-tab>
        </v-tabs>
        <router-view />
      </v-container>
    </v-main>
  </v-app>
</template>
