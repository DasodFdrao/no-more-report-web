<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOkrStore, STORAGE_KEY } from '@/stores/okr'
import { AREA_COLOR_POOL, AREA_ICON_POOL, AREA_LETTERS, type Area, type Goal, type Project } from '@/types'
import { isProjectCode, validateName } from '@/utils/validation'
import { parseBackup } from '@/utils/backup'
import { krYearOptions, todayISO } from '@/utils/date'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import HeroCard from '@/components/HeroCard.vue'
import ToastSnackbar from '@/components/ToastSnackbar.vue'
import { useToast } from '@/composables/useToast'

const store = useOkrStore()
const { t } = useI18n()
const { toast, toastMessage, notify } = useToast()
const fileInput = ref<HTMLInputElement | null>(null)

const manageYear = ref(store.activeYear)
const expandedAreas = ref<Set<string>>(new Set())

function toggleArea(id: string): void {
  const next = new Set(expandedAreas.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  expandedAreas.value = next
}

function goalsOf(areaId: string): Goal[] {
  return store.goals
    .filter((goal) => goal.areaId === areaId && goal.year === manageYear.value)
    .sort((a, b) => a.code.localeCompare(b.code))
}

function keyResultCount(goalId: string): number {
  return store.keyResults.filter((kr) => kr.goalId === goalId).length
}

function taskCount(projectId: string): number {
  return store.tasks.filter((task) => task.projectId === projectId).length
}

// 领域弹窗（新增/编辑）
const areaDialogOpen = ref(false)
const areaForm = reactive({ id: '', name: '', letter: 'A', icon: AREA_ICON_POOL[0] as string, color: AREA_COLOR_POOL[0] as string })
const areaErrors = reactive({ name: '', letter: '' })

function openArea(area?: Area): void {
  areaForm.id = area?.id || ''
  areaForm.name = area?.name || ''
  areaForm.letter = area?.letter || AREA_LETTERS.find((letter) => !store.areas.some((item) => item.letter === letter)) || 'A'
  // 新增时默认选未被占用的图标/配色，避免与示例数据重复而误报（P2-17）
  areaForm.icon = area?.icon || AREA_ICON_POOL.find((icon) => !store.areas.some((item) => item.icon === icon)) || AREA_ICON_POOL[0]
  areaForm.color = area?.color || AREA_COLOR_POOL.find((color) => !store.areas.some((item) => item.color === color)) || AREA_COLOR_POOL[0]
  areaErrors.name = areaErrors.letter = ''
  areaDialogOpen.value = true
}

const styleConfirmOpen = ref(false)

function saveArea(): void {
  // 字段级校验：名称不能为空、代号唯一，错误就地标红（area-management 规格）
  areaErrors.name = areaForm.name.trim() ? validateName(areaForm.name) : '领域名称不能为空'
  areaErrors.letter = store.areas.some((area) => area.id !== areaForm.id && area.letter === areaForm.letter)
    ? '编号代号已存在' : ''
  if (areaErrors.name || areaErrors.letter) { notify(areaErrors.name || areaErrors.letter); return }
  // 图标或配色与其他领域重复时先确认（area-management 规格）
  const duplicated = store.areas.some((area) => area.id !== areaForm.id
    && (area.icon === areaForm.icon || area.color === areaForm.color))
  if (duplicated) {
    styleConfirmOpen.value = true
    return
  }
  persistArea()
}

function persistArea(): void {
  try {
    if (areaForm.id) {
      store.updateArea(areaForm.id, { name: areaForm.name, letter: areaForm.letter, icon: areaForm.icon, color: areaForm.color })
    } else {
      store.addArea({ name: areaForm.name, letter: areaForm.letter, icon: areaForm.icon, color: areaForm.color })
    }
    notify(t('toast.areaSaved'))
    areaDialogOpen.value = false
  } catch (error) {
    notify(error instanceof Error ? error.message : t('toast.saved'))
  }
}

// 目标弹窗（新增/编辑）
const goalDialogOpen = ref(false)
const goalForm = reactive({ id: '', name: '', areaId: '' })
const goalErrors = reactive({ name: '' })

function openGoal(areaId: string, goal?: Goal): void {
  goalForm.id = goal?.id || ''
  goalForm.name = goal?.name || ''
  goalForm.areaId = goal?.areaId || areaId
  goalErrors.name = ''
  goalDialogOpen.value = true
}

// 编号由系统生成、只读展示（goal-management 规格）
const goalCodePreview = computed(() => {
  const goal = goalForm.id ? store.findGoal(goalForm.id) : undefined
  if (goal && goal.areaId === goalForm.areaId) return goal.code
  if (!goalForm.areaId) return ''
  try {
    return store.nextGoalCode(manageYear.value, goalForm.areaId)
  } catch {
    return ''
  }
})

function saveGoal(): void {
  goalErrors.name = validateName(goalForm.name)
  if (goalErrors.name) { notify(goalErrors.name); return }
  try {
    if (goalForm.id) {
      store.updateGoal(goalForm.id, { name: goalForm.name, areaId: goalForm.areaId })
    } else {
      store.addGoal({ name: goalForm.name, areaId: goalForm.areaId, year: manageYear.value })
    }
    notify(t('toast.goalSaved'))
    goalDialogOpen.value = false
  } catch (error) {
    notify(error instanceof Error ? error.message : t('toast.saved'))
  }
}

// 项目弹窗（新增/编辑）
const projectDialogOpen = ref(false)
const projectForm = reactive({ id: '', name: '', code: '' })
const projectErrors = reactive({ name: '', code: '' })

function openProject(project?: Project): void {
  projectForm.id = project?.id || ''
  projectForm.name = project?.name || ''
  projectForm.code = project?.code || ''
  projectErrors.name = projectErrors.code = ''
  projectDialogOpen.value = true
}

function saveProject(): void {
  projectErrors.name = validateName(projectForm.name)
  projectErrors.code = isProjectCode(projectForm.code) ? '' : '项目代号需为 2–3 位大写字母'
  if (!projectErrors.code && store.projects.some((item) => item.id !== projectForm.id && item.code === projectForm.code)) {
    projectErrors.code = '项目代号已存在'
  }
  if (projectErrors.name || projectErrors.code) { notify(projectErrors.name || projectErrors.code); return }
  try {
    if (projectForm.id) store.updateProject(projectForm.id, { name: projectForm.name, code: projectForm.code })
    else store.addProject({ name: projectForm.name, code: projectForm.code })
    notify(t('toast.projectSaved'))
    projectDialogOpen.value = false
  } catch (error) {
    notify(error instanceof Error ? error.message : t('toast.saved'))
  }
}

// 删除确认（领域/目标/项目）
const confirmState = reactive({
  open: false,
  title: '',
  message: '',
  action: (): void => {}
})

function askDelete(type: 'area' | 'goal' | 'project', item: Area | Goal | Project): void {
  confirmState.title = t(`data.action.delete${type === 'area' ? 'Area' : type === 'goal' ? 'Goal' : 'Project'}`)
  if (type === 'goal') confirmState.message = t('data.confirm.deleteGoal', { name: (item as Goal).name })
  else if (type === 'project') confirmState.message = t('data.confirm.deleteProject', { name: (item as Project).name })
  else confirmState.message = t('data.confirm.deleteArea')
  confirmState.action = () => {
    try {
      if (type === 'area') store.deleteArea(item.id)
      else if (type === 'goal') store.deleteGoal(item.id)
      else store.deleteProject(item.id)
      notify(t(`toast.${type}Saved`.replace('Saved', 'Deleted')))
    } catch (error) {
      notify(error instanceof Error ? error.message : t('toast.saved'))
    }
  }
  confirmState.open = true
}

function runConfirm(): void {
  confirmState.action()
  confirmState.action = () => {}
}

// 备份操作
function exportData(): void {
  const content = JSON.stringify(store.exportSnapshot(), null, 2)
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `workbench-${todayISO()}.json`
  link.click()
  URL.revokeObjectURL(url)
  notify(t('toast.backupExported'))
}

async function importData(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    store.importSnapshot(parseBackup(await file.text()))
    manageYear.value = store.activeYear
    notify(t('toast.importSuccess'))
  } catch {
    // 非法 JSON 与非法快照统一提示，不暴露解析异常（FIX-07）
    notify(t('toast.importFailed'))
  } finally {
    input.value = ''
  }
}

const backupConfirm = reactive({ open: false, mode: '' as 'reset' | 'clear' })
function askReset(): void { backupConfirm.open = true; backupConfirm.mode = 'reset' }
function askClear(): void { backupConfirm.open = true; backupConfirm.mode = 'clear' }
function runBackupConfirm(): void {
  if (backupConfirm.mode === 'reset') {
    store.resetToSeed()
    manageYear.value = store.activeYear
    notify(t('toast.resetDone'))
  } else {
    store.clearAll()
    manageYear.value = store.activeYear
    notify(t('toast.clearDone'))
  }
}

// 年份选项与关键结果年份口径一致，延伸到「当前年 + 1」以便先建新一年目标
const yearItems = computed(() => krYearOptions(store.years))
const sortedProjects = computed(() => store.projects.slice().sort((a, b) => a.code.localeCompare(b.code)))
</script>

<template>
  <div class="page-shell">
    <HeroCard :title="t('nav.data')" :subtitle="t('data.subtitle')" />
    <v-alert type="info" variant="tonal" class="mt-6" prepend-icon="mdi-information-outline">{{ t('data.alert') }}</v-alert>

    <!-- 领域管理 -->
    <div class="section-title">
      <v-icon icon="mdi-shape-outline" />
      {{ t('data.areaManagement') }}
      <v-spacer />
      <span class="year-select-label text-medium-emphasis">{{ t('app.year') }}</span>
      <v-select v-model.number="manageYear" :items="yearItems" density="compact" hide-details variant="underlined" style="max-width: 90px" />
    </div>
    <v-card variant="outlined" rounded="lg" class="soft-border pa-4">
      <div class="text-caption text-medium-emphasis mb-3">{{ t('data.areaHint') }}</div>
      <div v-for="area in store.areas" :key="area.id" class="mb-2 border-b">
        <div class="d-flex align-center ga-3 py-2">
          <v-btn size="x-small" variant="text" :icon="expandedAreas.has(area.id) ? 'mdi-chevron-down' : 'mdi-chevron-right'" @click="toggleArea(area.id)" />
          <v-icon :icon="area.icon" :color="area.color" size="22" />
          <span class="font-weight-bold">{{ area.letter }} · {{ area.name }}</span>
          <v-spacer />
          <v-btn size="x-small" variant="text" icon="mdi-pencil-outline" :title="t('data.action.editArea')" @click="openArea(area)" />
          <v-btn size="x-small" variant="text" color="error" icon="mdi-delete-outline" :title="t('data.action.deleteArea')" @click="askDelete('area', area)" />
        </div>
        <div v-if="expandedAreas.has(area.id)" class="pl-10 pb-3">
          <div v-for="goal in goalsOf(area.id)" :key="goal.id" class="d-flex align-center ga-2 py-1">
            <v-icon icon="mdi-flag-outline" size="16" color="primary" />
            <span>{{ goal.code }} · {{ goal.name }}</span>
            <span class="text-caption text-medium-emphasis">{{ t('data.goalCount', { n: keyResultCount(goal.id) }) }}</span>
            <v-spacer />
            <v-btn size="x-small" variant="text" icon="mdi-pencil-outline" @click="openGoal(area.id, goal)" />
            <v-btn size="x-small" variant="text" color="error" icon="mdi-delete-outline" @click="askDelete('goal', goal)" />
          </div>
          <v-btn size="x-small" variant="tonal" prepend-icon="mdi-plus" class="mt-2" @click="openGoal(area.id)">{{ t('data.action.addGoal') }}</v-btn>
        </div>
      </div>
      <v-btn class="mt-4" color="primary" variant="tonal" prepend-icon="mdi-plus" @click="openArea()">{{ t('data.action.addArea') }}</v-btn>
    </v-card>

    <!-- 项目管理 -->
    <div class="section-title">
      <v-icon icon="mdi-folder-outline" />
      {{ t('data.projectManagement') }}
    </div>
    <v-card variant="outlined" rounded="lg" class="soft-border pa-4">
      <div class="text-caption text-medium-emphasis mb-3">{{ t('data.projectHint') }}</div>
      <div v-for="project in sortedProjects" :key="project.id" class="d-flex align-center ga-3 py-2 border-b">
        <span class="font-weight-bold">{{ project.code }} · {{ project.name }}</span>
        <v-spacer />
        <span class="text-caption text-medium-emphasis">{{ t('data.taskCount', { n: taskCount(project.id) }) }}</span>
        <v-btn size="x-small" variant="text" icon="mdi-pencil-outline" @click="openProject(project)" />
        <v-btn size="x-small" variant="text" color="error" icon="mdi-delete-outline" @click="askDelete('project', project)" />
      </div>
      <v-btn class="mt-4" color="primary" variant="tonal" prepend-icon="mdi-plus" @click="openProject()">{{ t('data.action.addProject') }}</v-btn>
    </v-card>

    <!-- 数据备份 -->
    <div class="section-title">
      <v-icon icon="mdi-database-cog-outline" />
      {{ t('data.backup') }}
    </div>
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

    <!-- 领域弹窗 -->
    <v-dialog v-model="areaDialogOpen" max-width="520">
      <v-card rounded="lg">
        <v-card-title>{{ areaForm.id ? t('data.areaDialog.editTitle') : t('data.areaDialog.addTitle') }}</v-card-title>
        <v-card-text>
          <v-text-field v-model="areaForm.name" :label="t('data.areaDialog.nameLabel')" :error-messages="areaErrors.name" hide-details="auto" class="mb-3" />
          <v-select v-model="areaForm.letter" :items="AREA_LETTERS" :label="t('data.areaDialog.letterLabel')" :error-messages="areaErrors.letter" hide-details="auto" class="mb-3" />
          <div class="text-caption mb-2">{{ t('data.areaDialog.iconLabel') }}</div>
          <div class="d-flex flex-wrap ga-2 mb-4">
            <v-btn v-for="icon in AREA_ICON_POOL" :key="icon" :icon="icon" size="small" :variant="areaForm.icon === icon ? 'tonal' : 'text'" :color="areaForm.icon === icon ? 'primary' : undefined" @click="areaForm.icon = icon" />
          </div>
          <div class="text-caption mb-2">{{ t('data.areaDialog.colorLabel') }}</div>
          <div class="d-flex flex-wrap ga-2">
            <v-btn v-for="color in AREA_COLOR_POOL" :key="color" :icon="areaForm.color === color ? 'mdi-check' : 'mdi-circle-small'" size="small" variant="flat" :style="{ backgroundColor: color, color: '#ffffff' }" @click="areaForm.color = color" />
          </div>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn variant="text" @click="areaDialogOpen = false">{{ t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" @click="saveArea">{{ t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 目标弹窗 -->
    <v-dialog v-model="goalDialogOpen" max-width="460">
      <v-card rounded="lg">
        <v-card-title>{{ goalForm.id ? t('data.action.editGoal') : t('data.action.addGoal') }}</v-card-title>
        <v-card-text>
          <v-text-field v-model="goalForm.name" :label="t('data.goalDialog.nameLabel')" :error-messages="goalErrors.name" hide-details="auto" class="mb-3" />
          <v-text-field :model-value="goalCodePreview" :label="t('data.goalDialog.codeLabel')" readonly hide-details class="mb-3" />
          <v-select v-model="goalForm.areaId" :items="store.areas" item-title="name" item-value="id" :label="t('common.area')" :disabled="!goalForm.id" hide-details />
          <p class="text-caption text-medium-emphasis mt-3 mb-0">{{ t('data.goalDialog.hint') }}</p>
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn variant="text" @click="goalDialogOpen = false">{{ t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" @click="saveGoal">{{ t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 项目弹窗 -->
    <v-dialog v-model="projectDialogOpen" max-width="460">
      <v-card rounded="lg">
        <v-card-title>{{ projectForm.id ? t('data.action.editProject') : t('data.action.addProject') }}</v-card-title>
        <v-card-text>
          <v-text-field v-model="projectForm.name" :label="t('data.projectDialog.nameLabel')" :error-messages="projectErrors.name" hide-details="auto" class="mb-3" />
          <v-text-field v-model="projectForm.code" :label="t('data.projectDialog.codeLabel')" maxlength="3" :error-messages="projectErrors.code" hide-details="auto" />
        </v-card-text>
        <v-card-actions class="justify-end">
          <v-btn variant="text" @click="projectDialogOpen = false">{{ t('common.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" @click="saveProject">{{ t('common.save') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- 删除确认 -->
    <ConfirmDialog v-model="confirmState.open" :title="confirmState.title" :message="confirmState.message" :confirm-text="t('common.delete')" danger @confirm="runConfirm" />

    <!-- 备份危险操作确认 -->
    <ConfirmDialog
      v-model="backupConfirm.open"
      :title="backupConfirm.mode === 'reset' ? t('data.action.reset') : t('data.action.clear')"
      :message="backupConfirm.mode === 'reset' ? t('data.confirm.reset') : t('data.confirm.clear')"
      :confirm-text="backupConfirm.mode === 'reset' ? t('data.action.restoreConfirm') : t('data.action.clearConfirm')"
      danger
      @confirm="runBackupConfirm"
    />

    <!-- 图标/配色重复确认 -->
    <ConfirmDialog
      v-model="styleConfirmOpen"
      :title="t('common.confirm')"
      :message="t('data.areaDialog.duplicateStyle')"
      :confirm-text="t('common.save')"
      @confirm="persistArea"
    />

    <ToastSnackbar v-model="toast" :message="toastMessage" />
  </div>
</template>
