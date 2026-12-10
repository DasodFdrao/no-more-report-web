# 工作台快照 Schema 与校验规则

本文件提炼自 `src/types.ts`、`src/stores/okr.ts`、`src/utils/cycle.ts`、`src/utils/project.ts`、`src/utils/validation.ts` 与 `openspec/specs/data-model-persistence/spec.md`。生成 JSON 时以本文件为操作手册；如与项目代码不一致，以项目代码为准。

## 1. 顶层结构

```json
{
  "dataVersion": 1,
  "defaultYear": 2026,
  "years": [2026],
  "areas": [],
  "goals": [],
  "projects": [],
  "keyResults": [],
  "tasks": []
}
```

- `dataVersion` 必须为整数 `1`。
- `defaultYear` 必须为整数，且存在于 `years`；`years` 元素均为数字。
- 上述 8 个键必须全部存在，其中 `areas` / `goals` / `projects` / `keyResults` / `tasks` / `years` 必须是数组。
- 导入时 `activeYear` 取 `defaultYear`（若不在 `years` 则取 `years` 最大值）。

## 2. 实体字段与默认值

### Area（领域）

| 字段 | 类型 | 约束 / 默认值 |
| --- | --- | --- |
| `id` | string | 唯一，建议 `area-<随机十六进制>` |
| `name` | string | 必填、领域间唯一、符合名称规范 |
| `letter` | string | 单个 `A`–`Z` 大写字母，领域间不重复，用于目标编号 |
| `icon` | string | 取自下方图标池，不自定义 |
| `color` | string | 取自下方颜色池，不自定义 |

### Goal（目标）

| 字段 | 类型 | 约束 / 默认值 |
| --- | --- | --- |
| `id` | string | 唯一，建议 `goal-<随机十六进制>` |
| `year` | number | 所属年份，须加入 `years` |
| `areaId` | string | 必须存在于 `areas[].id` |
| `code` | string | `O-<Area.letter><序号>`，如 `O-W1` |
| `name` | string | 必填，符合名称规范 |

### Project（项目）

| 字段 | 类型 | 约束 / 默认值 |
| --- | --- | --- |
| `id` | string | 唯一，建议 `project-<随机十六进制>` |
| `name` | string | 必填、项目间唯一、符合名称规范 |
| `code` | string | 2–3 位大写字母 `^[A-Z]{2,3}$`，项目间不重复，作为任务编号前缀 |

### KeyResult（关键结果）

| 字段 | 类型 | 约束 / 默认值 |
| --- | --- | --- |
| `id` | string | 唯一，建议 `kr-<随机十六进制>` |
| `year` | number | 所属年份，须加入 `years` |
| `name` | string | 必填，符合名称规范 |
| `goalId` | string | 必须存在于 `goals[].id` |
| `code` | string | `<Goal.code>-KR<序号>`，如 `O-W1-KR1` |
| `status` | string | `未开始` / `进行中` / `已完成` / `已取消`，默认 `未开始` |
| `progress` | number | 0–100 整数；由月度复盘写入，新建默认 `0` |
| `monthlyReview` | boolean | 当前自然月是否有 `result` 非空的复盘；导入时会按当前自然月重算 |
| `reviews` | Review[] | 内嵌数组，按年月升序，同一年月至多一条；默认 `[]` |

### Review（月度复盘，内嵌于 KeyResult.reviews）

| 字段 | 类型 | 约束 / 默认值 |
| --- | --- | --- |
| `id` | string | 唯一，建议 `review-<随机十六进制>` |
| `year` / `month` | number | 均为整数，`month` 为 1–12；同一 KR 内年月组合不重复 |
| `goal` | string | 当月目标，可为空字符串 |
| `result` | string | 结果；非空时将该 KR 标记为当前自然月已复盘 |
| `analysis` | string | 分析，可为空字符串 |
| `progress` | number | 0–100 整数，构成月度进度轨迹 |

注：复盘没有「下月目标」字段；下月目标由下月复盘记录的 `goal`（当月目标）承载。写入多条复盘时按年月升序排序，`kr.progress` 与最后一条复盘（若含当前自然月，按其口径置后）的 `progress` 保持一致。

### Task（任务）

| 字段 | 类型 | 专项任务 | 循环任务 |
| --- | --- | --- | --- |
| `id` | string | 唯一，建议 `task-<随机十六进制>` | 同左 |
| `code` | string | `<Project.code>-<3位序号>`；无项目为 `T-<3位序号>` | 同左 |
| `title` | string | 必填，符合名称规范 | 同左 |
| `projectId` | string | 存在于 `projects[].id` 或 `""` | 同左 |
| `krId` | string | 存在于 `keyResults[].id` 或 `""` | 同左 |
| `status` | string | `未开始` / `进行中` / `已完成` / `已取消`，默认 `未开始` | 只能是 `未开始` / `进行中` / `已取消`（`已完成` 由应用转为重置完成日） |
| `progress` | number | 0–100 整数；有 `checklist` 时须等于 `round(已勾选项数 / 总数 * 100)`，否则默认 `0` | 固定 `0` |
| `priority` | string | `🌟` 至 `🌟🌟🌟🌟🌟`，默认 `🌟🌟🌟` | 同左 |
| `startDate` | string | `""` | `YYYY-MM-DD` 起算日，默认当天 |
| `dueDate` | string | `YYYY-MM-DD` 或 `""` | 固定 `""` |
| `doneDate` | string | `status === '已完成'` 时为完成日 `YYYY-MM-DD`，否则 `""` | 固定 `""` |
| `note` | string | 备注，默认 `""` | 同左 |
| `type` | string | `专项任务` | `循环任务` |
| `cycleRule` | object \| null | 固定 `null` | 必填且结构合法（见第 5 节） |
| `checklist` | `{text: string, done: boolean}[]` | 数组，可为空 | 固定 `[]` |
| `lastCompletedAt` | string | 固定 `""` | 最近完成日 `YYYY-MM-DD` 或 `""` |

## 3. 编号与 ID 规则

- **id**：校验仅要求为 string，但必须全局唯一。推荐 `<实体前缀>-<32位小写十六进制>`，避免与基线冲突。
- **Goal.code**：按「同 `year` + 同 `areaId`」筛选现有目标，取匹配 `^O-<letter>(\d+)$` 的最大序号 + 1，拼成 `O-<letter><序号>`（序号不补零）。
- **KeyResult.code**：按「同 `goalId`」筛选现有 KR，取匹配 `^<Goal.code>-KR(\d+)$` 的最大序号 + 1，拼成 `<Goal.code>-KR<序号>`（不补零）。
- **Task.code**：按项目 `code`（无项目时为 `T`）作为前缀，筛选所有同前缀任务，取匹配 `^<prefix>-(\d+)$` 的最大序号 + 1，**补零至 3 位**，如 `PRJ-001`、`T-004`。
- 追加多条同前缀实体时逐条递增序号，不能重复使用同一序号。
- 引用关系：`Goal.areaId → Area.id`，`KeyResult.goalId → Goal.id`，`Task.krId → KeyResult.id`（可空），`Task.projectId → Project.id`（可空）。只存 `id`，不存名称或代号副本。

## 4. 枚举、名称与图标池

- 状态：`未开始`、`进行中`、`已完成`、`已取消`（KR 与 Task 共用）。
- 任务类型：`专项任务`、`循环任务`。
- 名称校验：去除首尾空白后非空；不得含零宽字符 `\\u200B-\\u200D\\uFEFF` 或 `\\r\\n\\t`；按「码点 >127 记 2，其余记 1」计算宽度 ≤ 50（约 25 个汉字）。
- `Area.icon` 图标池（20 项，不可自定义）：`mdi-briefcase-outline`、`mdi-heart-pulse`、`mdi-baby-carriage`、`mdi-home-outline`、`mdi-book-open-variant`、`mdi-laptop`、`mdi-dumbbell`、`mdi-sprout`、`mdi-palette`、`mdi-account-group`、`mdi-cash`、`mdi-airplane`、`mdi-food`、`mdi-cart-outline`、`mdi-music`、`mdi-gamepad-variant-outline`、`mdi-car-outline`、`mdi-camera-outline`、`mdi-school`、`mdi-timer-outline`。
- `Area.color` 颜色池（20 项，不可自定义）：`#4f46e5`、`#059669`、`#ea580c`、`#db2777`、`#0891b2`、`#7c3aed`、`#ca8a04`、`#dc2626`、`#0d9488`、`#16a34a`、`#65a30d`、`#0284c7`、`#2563eb`、`#9333ea`、`#c026d3`、`#e11d48`、`#d97706`、`#a16207`、`#475569`、`#9a3412`。
- 图标与配色允许不同领域重复（界面会弹确认），但优先选未占用项以保持区分度。

## 5. 循环规则 `cycleRule`

```json
{ "freq": "daily", "weekdays": [], "days": [1], "interval": 1, "time": "" }
```

| 字段 | 类型 | 约束 |
| --- | --- | --- |
| `freq` | string | `daily` / `weekly` / `weekdays` / `monthly` / `every_n_days` |
| `weekdays` | number[] | 1–7 整数（周一为 1）；`freq === 'weekdays'` 时不得为空 |
| `days` | number[] | 0–31 整数，0 表示「每月最后一天」；`freq === 'monthly'` 时不得为空 |
| `interval` | number | 1–1000 整数，供 `every_n_days` 使用 |
| `time` | string | 可选提醒时间字符串，默认 `""` |

自然语义对应：每天 = `daily`；每周（自然周一次）= `weekly`；每周固定日 = `weekdays`；每月固定日 = `monthly`；每 N 天 = `every_n_days`。`monthly` 选中 31 号在小月不命中，不夹取到月末，月末执行应选 `days: [0]`。

## 6. 导入边界校验项（全部必须通过）

来自 `isValidSnapshot` 与 `isValidCycleRule`：

1. 顶层八个键存在，六个数组字段确为数组。
2. `dataVersion === 1`；`defaultYear` 为整数且存在于 `years`；`years` 元素均为数字。
3. 每个 `Area` 有 string `id`，`letter` 为单个 A–Z 大写字母且领域间不重复。
4. 每个 `Goal` 有 string `id`，`areaId` 存在于 `areas`。
5. 每个 `KeyResult` 有 string `id`，`goalId` 存在于 `goals`，`status` 为合法枚举，`reviews` 为数组，且同一 KR 内 `year-month` 不重复（`year`、`month` 均为整数）。
6. 每个 `Task` 有 string `id`，`status` / `type` 为合法枚举；`krId`、`projectId` 为空或存在于对应表；`type === '循环任务'` 时 `cycleRule` 合法；`checklist` 为数组。

校验通过后，导入时会重算所有 KR 的 `monthlyReview`（按当前自然月是否存在 `result.trim()` 非空的复盘）。

## 7. 导入后展示口径（避免「导入了却看不到」）

- **活跃年份**：默认取 `defaultYear`。目标、关键结果与看板年份筛选按 `year` 匹配，新增其他年份数据时须把该年份加入 `years`，必要时把 `defaultYear` 设为该年份。
- **任务看板**：只显示「未关联 KR 的专项任务」+「关联当年 KR 的任务」；**未关联 KR 的循环任务不进看板**，只出现在「今日聚焦」。
- **今日聚焦**：专项任务仅在 `dueDate <= 今天` 且状态为未开始/进行中时出现；循环任务按 `cycleRule` 命中时出现，且 `startDate` 之后才生效。
- **复盘菜单**：月末最后两天才提示待复盘与下月目标；数据本身任何月份都可写入 `reviews`。
