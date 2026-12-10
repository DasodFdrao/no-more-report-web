// 中文语言包：所有界面文案集中于此，组件不直接写中文字面量。
export default {
  app: {
    title: '工作台',
    localEdition: '本地版',
    localStorage: '本地存储',
    year: '年份',
    collapseDrawer: '收起边栏',
    expandDrawer: '展开边栏',
    drawerTip1: '数据保存在当前浏览器，',
    drawerTip2: '记得定期导出备份。'
  },
  nav: {
    focus: '今日聚焦',
    tasks: '任务看板',
    dashboard: 'OKR 总览',
    data: '数据管理'
  },
  tab: {
    focus: '聚焦',
    tasks: '任务',
    dashboard: 'OKR',
    data: '数据'
  },
  common: {
    confirm: '确认',
    cancel: '取消',
    save: '保存',
    ok: '确定',
    delete: '删除',
    close: '关闭',
    area: '领域',
    status: '状态',
    progress: '进度',
    goal: '目标',
    operation: '{name} 操作',
    items: '{n} 项'
  },
  area: {
    work: '事业',
    health: '健康',
    parenting: '育儿',
    life: '生活',
    other: '未关联'
  },
  krStatus: {
    notStarted: '未开始',
    inProgress: '进行中',
    done: '已完成',
    cancelled: '已取消'
  },
  taskStatus: {
    todo: '待开始',
    inProgress: '进行中',
    done: '已完成',
    cancelled: '已取消'
  },
  taskType: {
    once: '专项任务',
    recurring: '循环任务'
  },
  taskTypeBadge: {
    once: '专项',
    recurring: '循环'
  },
  badge: {
    overdue: '已逾期',
    highPriority: '高优先级',
    done: '已完成',
    cancelled: '已取消',
    today: '今日'
  },
  weekday: {
    '1': '一',
    '2': '二',
    '3': '三',
    '4': '四',
    '5': '五',
    '6': '六',
    '7': '日'
  },
  cycle: {
    daily: '每天',
    weekly: '每周',
    weekdays: '每周 {days}',
    monthly: '每月 {day} 日',
    everyNDays: '每 {interval} 天',
    specifyDay: '指定日',
    recurring: '循环任务',
    freq: '重复频率',
    selectWeekdays: '选择星期（可多选）',
    weekdayOption: '周{day}',
    day: '每月几号',
    interval: '间隔天数',
    time: '执行时间点（可选）'
  },
  stat: {
    kr: '关键结果',
    active: '进行中',
    done: '已完成',
    reviewPending: '待复盘',
    taskDone: '任务完成',
    total: '总任务',
    overdue: '已逾期',
    todayTasks: '今日任务',
    nextGoal: '待定下月目标'
  },
  filter: {
    area: '按领域筛选',
    project: '按项目筛选',
    kr: '按关键结果筛选',
    allArea: '全部领域',
    allProject: '全部项目',
    allKr: '全部 KR'
  },
  kr: {
    editTitle: '编辑关键结果',
    addTitle: '新增关键结果',
    name: 'KR 名称',
    goal: '目标',
    krNo: 'KR 编号',
    newGoal: '新建目标…',
    newGoalId: '新目标 ID',
    newGoalName: '新目标名称',
    monthlyReview: '已完成本月复盘',
    reviewed: '本月已复盘',
    reviewPending: '待复盘',
    ungrouped: '未分组'
  },
  review: {
    title: '月度复盘',
    filledCount: '已填结果 {n} / 12 个月',
    month: '{n} 月',
    goal: '目标',
    result: '结果',
    analysis: '分析',
    nextGoal: '下月目标',
    hint: '复盘计数仅统计已填写结果的月份；下月目标用于月末提醒。',
    delete: '删除本月复盘',
    save: '保存复盘',
    confirmTitle: '确认删除复盘',
    confirmMessage: '确定删除 {year} 年 {month} 月的复盘吗？删除后无法恢复。'
  },
  task: {
    editTitle: '编辑任务',
    addTitle: '新增任务',
    name: '任务名称',
    relatedKr: '关联 KR',
    noKr: '不关联 KR（临时任务）',
    project: '项目（可选，可直接输入新项目）',
    projectCode: '项目代号',
    projectCodePlaceholder: '如 BXG',
    projectCodeHint: '3 个大写字母，保存时自动转正',
    priority: '优先级',
    dueDate: '截止日期',
    type: '任务类型',
    note: '备注',
    checklist: '任务清单',
    addChecklist: '添加一项',
    checklistText: '子任务内容',
    dueDateLabel: '截止 {date}',
    noDue: '无截止日期',
    doneAt: ' · 完成于 {date}',
    reviewPending: '待复盘'
  },
  dashboard: {
    title: '{year} OKR 工作台',
    subtitle: '关键结果与任务，一个入口全部管理',
    overallProgress: '总体进度',
    areaProgress: '领域进度',
    areaDone: '{done}/{total} 完成',
    areaDetail: '进行中 {active} · 平均进度 {progress}%',
    focus: '进行中重点',
    krTotal: '共 {n} 项',
    groupCount: '（{n} 项）',
    taskCount: '{n} 任务',
    reviewCount: '{n} 复盘',
    noKr: '该领域暂无关键结果',
    empty: '{year} 年还没有关键结果，点击右上角「新增关键结果」开始。',
    progressTitle: '设置进度（0-100）',
    progressLabel: '进度百分比',
    menu: {
      progress: '调整进度',
      status: '切换状态',
      review: '填写复盘',
      tasks: '查看任务',
      edit: '编辑关键结果',
      delete: '删除关键结果'
    },
    confirmTitle: '确认删除关键结果',
    confirmMessage: '确定删除「{name}」吗？关联的任务和复盘也会一并删除，且不可恢复。'
  },
  taskBoard: {
    subtitle: '任务持续管理不设年份；此处按当前年份关联 KR 筛选',
    items: '{n} 项',
    noTasks: '暂无任务',
    menu: {
      edit: '编辑任务',
      sync: '同步 KR 进度',
      restore: '恢复任务',
      delete: '删除任务'
    },
    confirmTitle: '确认删除任务',
    confirmMessage: '确定删除「{name}」吗？删除后不可恢复。'
  },
  focus: {
    subtitle: '{date} · 只展示此刻真正需要推动的事',
    openBoard: '打开任务看板',
    openDashboard: '查看 OKR 总览',
    todayTasks: '今天应该进行的任务',
    todayTasksHint: '未完成 / 未取消，截止日期不晚于今天',
    noTodayTasks: '今天没有到期或逾期任务，可以专注推进长期目标。',
    cycleTrigger: '按循环规则触发 · {rule}',
    reviewReminder: '月末复盘提醒',
    reviewPeriod: '{year} 年 {month} 月',
    onlyMonthEnd: '仅每月最后两天显示',
    reviewHint: '每月最后两天会自动列出未完成、未取消且未复盘的 KR，并提醒补充下月目标。',
    reviewCleared: '本月待复盘 KR 已清空。',
    nextGoalReminder: '下月目标提醒',
    nextGoalHint: '未完成 / 未取消且未填下月目标',
    nextGoalCleared: '所有进行中的 KR 都已设定下月目标。',
    missingNextGoal: '尚缺下月目标',
    setNextGoal: '设定下月目标',
    menu: {
      complete: '完成并刷新',
      markDone: '标记完成',
      viewBoard: '在看板中查看',
      fillReview: '填写复盘',
      markReviewed: '标记已复盘'
    }
  },
  data: {
    subtitle: '当前项目不连接服务器，所有数据都保存在这个浏览器的本地存储中。',
    alert: '清理浏览器数据、更换浏览器或换设备都会导致数据不可见。建议定期导出 JSON 备份。',
    backup: '备份与恢复',
    areaManagement: '领域管理',
    areaHint: '领域用于给 KR 分类，可自由新增、改名与更换图标配色。',
    areaCount: '{n} 个 KR',
    storage: '存储位置：浏览器 localStorage，键名 {key}',
    importHint: '导入会覆盖当前所有数据，请先导出备份。',
    action: {
      export: '导出 JSON 备份',
      import: '导入 JSON 备份',
      reset: '恢复初始数据',
      clear: '清空数据',
      restoreConfirm: '恢复',
      clearConfirm: '清空',
      addArea: '新增领域',
      renameArea: '重命名',
      editStyle: '更换图标配色',
      deleteArea: '删除领域'
    },
    confirm: {
      reset: '这会覆盖当前浏览器中的全部 OKR 数据，确定继续吗？',
      clear: '这会删除当前浏览器中的全部 OKR 数据，确定继续吗？建议先导出备份。',
      deleteArea: '确定删除这个领域吗？'
    },
    areaDialog: {
      addTitle: '新增领域',
      renameTitle: '重命名领域',
      styleTitle: '更换图标与配色',
      nameLabel: '领域名称',
      iconLabel: '图标',
      colorLabel: '配色',
      usedHint: '仍有 {n} 个 KR 使用该领域，请先修改它们。'
    }
  },
  toast: {
    progressUpdated: '进度已更新',
    markPending: '已标记为待复盘',
    markReviewed: '已标记为本月复盘完成',
    krDeleted: '已删除关键结果',
    krSaved: '已保存关键结果',
    reviewSaved: '复盘已保存',
    recurringRefreshed: '循环任务已完成并刷新',
    statusUpdated: '任务状态已更新',
    taskRestored: '任务已恢复',
    krProgressSynced: 'KR 进度已更新为 {progress}%',
    taskDeleted: '任务已删除',
    taskSaved: '任务已保存',
    backupExported: '备份文件已导出',
    importSuccess: '数据导入成功',
    importFailed: '导入失败',
    resetDone: '已恢复为工作台初始数据',
    clearDone: '已清空当前浏览器中的数据',
    areaAdded: '领域已新增',
    areaRenamed: '领域已重命名',
    areaUpdated: '领域样式已更新',
    areaDeleted: '领域已删除',
    areaNameExists: '领域名称已存在',
    areaSaveFailed: '领域保存失败'
  }
}
