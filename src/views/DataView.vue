<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOkrStore, STORAGE_KEY } from '@/stores/okr'
import { AREA_COLOR_POOL, AREA_ICON_POOL, type Area } from '@/types'
import { useLabels } from '@/i18n/labels'
import { todayISO } from '@/utils/date'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import HeroCard from '@/components/HeroCard.vue'
import ToastSnackbar from '@/components/ToastSnackbar.vue'
import { useToast } from '@/composables/useToast'

const store = useOkrStore()
const { t } = useI18n()
const { area } = useLabels()
const fileInput = ref<HTMLInputElement | null>(null)
const { toast, toastMessage, notify } = useToast()

const confirmState = ref({ open: false, mode: '' as 'reset' | 'clear' })

function exportData(): void {
  const content = JSON.stringify(store.exportSnapshot(), null, 2)
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `okr-workbench-${todayISO()}.json`
  link.click()
  URL.revokeObjectURL(url)
  notify(t('toast.backupExported'))
}

async function importData(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    store.importSnapshot(JSON.parse(await file.text()))
    notify(t('toast.importSuccess'))
  } catch (error) {
    notify(error instanceof Error ? error.message : t('toast.importFailed'))
  } finally {
    input.value = ''
  }
}

function askReset(): void {
  confirmState.value = { open: true, mode: 'reset' }
}

function askClear(): void {
  confirmState.value = { open: true, mode: 'clear' }
}

function runConfirm(): void {
  if (confirmState.value.mode === 'reset') {
    store.resetToSeed()
    notify(t('toast.resetDone'))
  } else {
    store.clearAll()
    notify(t('toast.clearDone'))
  }
}

function usageCount(name: string): number {
  return store.items.filter((item) => item.area === name).length
}

const areaDialogOpen = ref(false)
const areaDialogMode = ref<'add' | 'rename' | 'style'>('add')
const editingAreaId = ref('')
const areaForm = reactive<{ name: string; icon: string; color: string }>({
  name: '',
  icon: AREA_ICON_POOL[0],
  color: AREA_COLOR_POOL[0]
})

function openAddArea(): void {
  areaDialogMode.value = 'add'
  editingAreaId.value = ''
  areaForm.name = ''
  areaForm.icon = AREA_ICON_POOL[store.areas.length % AREA_ICON_POOL.length]
  areaForm.color = AREA_COLOR_POOL[store.areas.length % AREA_COLOR_POOL.length]
  areaDialogOpen.value = true
}

function openRenameArea(item: Area): void {
  areaDialogMode.value = 'rename'
  editingAreaId.value = item.id
  areaForm.name = item.name
  areaDialogOpen.value = true
}

function openStyleArea(item: Area): void {
  areaDialogMode.value = 'style'
  editingAreaId.value = item.id
  areaForm.icon = item.icon
  areaForm.color = item.color
  areaDialogOpen.value = true
}

function saveAreaDialog(): void {
  const name = areaForm.name.trim()
  if (areaDialogMode.value !== 'style') {
    if (!name) return
    if (store.areas.some((item) => item.name === name && item.id !== editingAreaId.value)) {
      notify(t('toast.areaNameExists'))
      return
    }
  }
  try {
    if (areaDialogMode.value === 'add') {
      store.addArea(name)
      notify(t('toast.areaAdded'))
    } else if (areaDialogMode.value === 'rename') {
      store.renameArea(editingAreaId.value, name)
      notify(t('toast.areaRenamed'))
    } else {
      store.updateArea(editingAreaId.value, { icon: areaForm.icon, color: areaForm.color })
      notify(t('toast.areaUpdated'))
    }
    areaDialogOpen.value = false
  } catch {
    notify(t('toast.areaSaveFailed'))
  }
}

const deleteAreaOpen = ref(false)
const areaToDelete = ref<Area | null>(null)

function askDeleteArea(item: Area): void {
  const used = usageCount(item.name)
  if (used) {
    notify(t('data.areaDialog.usedHint', { n: used }))
    return
  }
  areaToDelete.value = item
  deleteAreaOpen.value = true
}

function runDeleteArea(): void {
  if (areaToDelete.value) store.deleteArea(areaToDelete.value.id)
  areaToDelete.value = null
  notify(t('toast.areaDeleted'))
}
</script>

<template>
  <div class="page-shell">
    <HeroCard :title="t('nav.data')" :subtitle="t('data.subtitle')" />

    <v-alert type="info" variant="tonal" class="mt-6" prepend-icon="mdi-information-outline">
      {{ t('data.alert') }}
    </v-alert>

    <div class="section-title">{{ t('data.areaManagement') }}</div>
    <v-card variant="outlined" rounded="lg" class="soft-border pa-4">
      <div class="text-caption text-medium-emphasis mb-3">{{ t('data.areaHint') }}</div>
      <div v-for="item in store.areas" :key="item.id" class="d-flex align-center ga-3 py-2 border-b">
        <v-icon :icon="item.icon" :color="item.color" size="22" />
        <span class="font-weight-bold">{{ area(item.name) }}</span>
        <v-spacer />
        <span class="text-caption text-medium-emphasis">{{ t('data.areaCount', { n: usageCount(item.name) }) }}</span>
        <v-btn size="x-small" variant="text" icon="mdi-pencil-outline" :title="t('data.action.renameArea')" @click="openRenameArea(item)" />
        <v-btn size="x-small" variant="text" icon="mdi-palette" :title="t('data.action.editStyle')" @click="openStyleArea(item)" />
        <v-btn size="x-small" variant="text" color="error" icon="mdi-delete-outline" :title="t('data.action.deleteArea')" @click="askDeleteArea(item)" />
      </div>
      <v-btn class="mt-4" color="primary" variant="tonal" prepend-icon="mdi-plus" @click="openAddArea">
        {{ t('data.action.addArea') }}
      </v-btn>
    </v-card>

    <div class="section-title">{{ t('data.backup') }}</div>
    <v-card variant="outlined" rounded="lg" class="soft-border pa-4">
      <div class="text-body-2 mb-1">{{ t('data.storage', { key: STORAGE_KEY }) }}</div>
      <div class="text-caption text-medium-emphasis mb-4">{{ t('data.importHint') }}</div>
      <div class="d-flex flex-wrap ga-3">
        <v-btn color="primary" variant="flat" prepend-icon="mdi-download" @click="exportData">{{ t('data.action.export') }}</v-btn>
        <v-btn variant="outlined" class="soft-border" prepend-icon="mdi-upload" @click="fileInput?.click()">{{ t('data.action.import') }}</v-btn>
        <v-btn variant="outlined" class="soft-border" prepend-icon="mdi-restore" @click="askReset">{{ t('data.action.reset') }}</v-btn>
        <v-btn color="error" variant="tonal" prepend-icon="mdi-delete-outline" @click="askClear">{{ t('data.action.clear') }}</v-btn>
        <input ref="fileInput" type="file" accept="application/json,.json" class="d-none" @change="importData" />
      </div>
    </v-card>

    <v-dialog v-model="areaDialogOpen" max-width="460">
      <v-card rounded="lg">
        <v-card-title>
          {{ areaDialogMode === 'add' ? t('data.areaDialog.addTitle') : areaDialogMode === 'rename' ? t('data.areaDialog.renameTitle') : t('data.areaDialog.styleTitle') }}
        </v-card-title>
        <v-card-text>
          <v-text-field
            v-if="areaDialogMode !== 'style'"
            v-model="areaForm.name"
            :label="t('data.areaDialog.nameLabel')"
            hide-details
            autofocus
          />
          <template v-else>
            <div class="text-caption mb-2">{{ t('data.areaDialog.iconLabel') }}</div>
            <div class="d-flex flex-wrap ga-2">
              <v-btn
                v-for="icon in AREA_ICON_POOL"
                :key="icon"
                :icon="icon"
                size="small"
                :variant="areaForm.icon === icon ? 'tonal' : 'text'"
                :color="areaForm.icon === icon ? 'primary' : undefined"
                @click="areaForm.icon = icon"
              />
            </div>
            <div class="text-caption mt-5 mb-2">{{ t('data.areaDialog.colorLabel') }}</div>
            <div class="d-flex flex-wrap ga-2">
              <v-btn
                v-for="color in AREA_COLOR_POOL"
                :key="color"
                :icon="areaForm.color === color ? 'mdi-check' : 'mdi-circle-small'"
                size="small"
                variant="flat"
                :style="{ backgroundColor: color, color: '#ffffff' }"
                @click="areaForm.color = color"
              />
            </div>
          </template>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="areaDialogOpen = false">{{ t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" @click="saveAreaDialog">{{ t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <ConfirmDialog
      v-model="confirmState.open"
      :title="confirmState.mode === 'reset' ? t('data.action.reset') : t('data.action.clear')"
      :message="confirmState.mode === 'reset' ? t('data.confirm.reset') : t('data.confirm.clear')"
      :confirm-text="confirmState.mode === 'reset' ? t('data.action.restoreConfirm') : t('data.action.clearConfirm')"
      danger
      @confirm="runConfirm"
    />
    <ConfirmDialog
      v-model="deleteAreaOpen"
      :title="t('data.action.deleteArea')"
      :message="t('data.confirm.deleteArea')"
      :confirm-text="t('common.delete')"
      danger
      @confirm="runDeleteArea"
    />
    <ToastSnackbar v-model="toast" :message="toastMessage" />
  </div>
</template>
