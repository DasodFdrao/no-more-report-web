# data-model-persistence Specification

## Purpose

定义工作台的应用数据快照结构及其在浏览器 localStorage 中的持久化行为，包括读取与回退、快照有效性校验、内置示例数据与写回时机。该能力是所有业务功能的数据基础。

## Requirements

### Requirement: 应用数据快照结构

系统 SHALL 使用统一的应用数据快照结构描述全部业务数据，顶层字段如下：

| 字段 | 含义 | 约束 |
| --- | --- | --- |
| `dataVersion` | 数据格式版本 | 当前为 1；结构发生不兼容变更时递增，用于识别并升级旧备份 |
| `defaultYear` | 默认年份 | 必须存在于 `years` 中 |
| `years` | 已有年份列表 | 数字数组 |
| `areas` | 领域 | Area 数组 |
| `goals` | 目标 | Goal 数组 |
| `projects` | 项目 | Project 数组 |
| `keyResults` | 关键结果 | 每条记录内嵌其复盘记录 |
| `tasks` | 任务 | Task 数组 |

只依附于父实体存在、无独立查询需求的子数据 SHALL 嵌套存储；有独立生命周期或跨实体查询需求的实体 SHALL 以数组扁平存储并通过 id 引用。据此，复盘记录嵌套在所属关键结果下。

#### Scenario: 持久化格式

- **WHEN** 应用将数据写入 localStorage
- **THEN** 存储键为 `workbench:v1`，内容为序列化后的完整应用数据快照

### Requirement: 实体字段定义

系统 SHALL 按下列定义存储各实体字段。

**领域（Area）**

| 字段 | 含义 | 取值 / 约束 |
| --- | --- | --- |
| `id` | 唯一标识 | 系统生成 |
| `name` | 领域名称 | 唯一；目标以 `areaId` 引用 |
| `letter` | 编号代号 | 唯一；单个 A–Z 大写字母，领域间不重复，用于目标编号 |
| `icon` | 图标 | 取自图标池 |
| `color` | 颜色 | 取自颜色池 |

**目标（Goal）**

| 字段 | 含义 | 取值 / 约束 |
| --- | --- | --- |
| `id` | 唯一标识 | 系统生成 |
| `year` | 所属年份 | — |
| `areaId` | 所属领域 | 必须存在于领域表 |
| `code` | 目标编号 | `O-<领域代号><序号>`，如 `O-E1` |
| `name` | 目标名称 | 必填 |

**项目（Project）**

| 字段 | 含义 | 取值 / 约束 |
| --- | --- | --- |
| `id` | 唯一标识 | 系统生成 |
| `name` | 项目名称 | 唯一 |
| `code` | 项目代号 | 2–3 位大写字母，项目间不重复；作为任务编号前缀 |

**关键结果（KeyResult）**

| 字段 | 含义 | 取值 / 约束 |
| --- | --- | --- |
| `id` | 唯一标识 | 系统生成 |
| `year` | 所属年份 | — |
| `name` | 名称 | 必填 |
| `goalId` | 所属目标 | 必填 |
| `code` | 关键结果编号 | 由目标编号派生，用户不可编辑 |
| `status` | 状态 | `未开始` / `进行中` / `已完成` / `已取消` |
| `progress` | 进度 | 0–100 整数；仅由月度复盘写入 |
| `monthlyReview` | 当月是否已复盘 | 当月复盘结果非空时为 true |
| `reviews` | 月度复盘记录 | 嵌套数组，按月升序；同一月份至多一条 |

**任务（Task）**

| 字段 | 含义 | 取值 / 约束 |
| --- | --- | --- |
| `id` | 唯一标识 | 系统生成 |
| `code` | 任务编号 | 唯一；`项目代号-序号`；未关联项目时为 `T-序号` |
| `title` | 标题 | 必填 |
| `projectId` | 关联项目 | 可为空；为空时任务不属于任何项目 |
| `krId` | 关联关键结果 | 可为空；为空的专项任务不关联任何关键结果 |
| `status` | 状态 | `未开始` / `进行中` / `已完成` / `已取消` |
| `progress` | 进度 | 0–100 整数；仅专项任务，含清单时按勾选比例推导 |
| `priority` | 优先级 | 默认「🌟🌟🌟」 |
| `startDate` | 起算日 | 仅循环任务；周期推算的基准日，默认创建日，可为空（兼容旧数据） |
| `dueDate` | 到期日 | 仅专项任务；可为空 |
| `doneDate` | 完成日 | 仅专项任务 |
| `note` | 备注 | — |
| `type` | 类型 | 选项为`专项任务` / `循环任务` |
| `cycleRule` | 周期规则 | 仅循环任务；结构见 cycle-rules |
| `checklist` | 清单 | 仅专项任务 |
| `lastCompletedAt` | 最近完成日 | 仅循环任务 |

**复盘（Review）**

| 字段 | 含义 | 取值 / 约束 |
| --- | --- | --- |
| `id` | 唯一标识 | 系统生成 |
| `year` / `month` | 复盘年月 | 同一关键结果下同一年月至多一条 |
| `goal` | 当月目标 | — |
| `result` | 结果 | 非空时将该关键结果标记为已复盘 |
| `analysis` | 分析 | — |
| `progress` | 当月进度 | 0–100，构成月度进度轨迹 |

#### Scenario: 枚举取值约束

- **WHEN** 快照中任务的 `type` 不在「专项任务 / 循环任务」中，或关键结果 / 任务的状态不在四个约定值中
- **THEN** 该快照视为无效

### Requirement: 实体关系与删除行为

系统 SHALL 按下图维护实体引用关系，并在被引用方删除时按表处理。

```mermaid
erDiagram
    AREA ||--o{ GOAL : "areaId"
    GOAL ||--o{ KEY_RESULT : "goalId"
    KEY_RESULT ||--o{ TASK : "krId（可空）"
    KEY_RESULT ||--|| REVIEW : "内嵌 reviews"
    PROJECT ||--o{ TASK : "projectId（可空）"
```

实体之间的引用 SHALL 一律使用 `id`，不存储被引用实体的名称或代号副本；展示时按 id 关联查询。

| 引用方 | 被引用方 | 被引用方删除时 |
| --- | --- | --- |
| `Goal.areaId` | `Area.id` | 阻止删除 |
| `Kr.goalId` | `Goal.id` | 确认后级联删除其下关键结果 |
| `Task.krId` | `Kr.id` | 置空，任务保留 |
| `Task.projectId` | `Project.id` | 阻止删除 |
| `Kr.reviews` | —（内嵌于所属关键结果） | 随所属关键结果一并删除 |

#### Scenario: 改名不触及引用方

- **WHEN** 某个领域、目标或项目被重命名 / 改代号
- **THEN** 引用它的数据无需改写，展示时按 `id` 关联取最新名称与编号

#### Scenario: 删除顺序约束

- **WHEN** 用户删除一个仍被其他数据引用的领域或项目
- **THEN** 操作被阻止，必须先解除引用

### Requirement: 读取与回退

系统 SHALL 在启动时从 localStorage 读取快照；不存在快照时使用内置示例数据启动；快照存在但无法解析或未通过有效性校验时，SHALL 使用空快照启动并输出警告。

空快照包含 `dataVersion` 1、`defaultYear` 与 `years` 为当前年份，其余数组均为空。

#### Scenario: 存在合法快照

- **WHEN** localStorage 中存在键 `workbench:v1` 且内容可解析为合法快照
- **THEN** 应用使用该快照作为初始数据

#### Scenario: 首次使用

- **WHEN** localStorage 中不存在该键，或运行环境不支持 localStorage
- **THEN** 应用使用内置示例数据启动

#### Scenario: 数据损坏或无效

- **WHEN** localStorage 中已有数据但无法解析，或快照未通过有效性校验
- **THEN** 应用使用空快照启动，并输出警告日志，不抛出错误中断应用

#### Scenario: 旧版本数据不迁移

- **WHEN** 本地仅存在旧版本存储键（`okr-workbench:v1`），或用户导入旧结构备份
- **THEN** 旧存储键不被读取（按首次使用处理，使用内置示例启动）
- **AND** 旧结构备份因未通过有效性校验而被拒绝
- **AND** 系统不提供自动迁移

### Requirement: 内置示例数据

系统 SHALL 内置一份精简示例数据，用于首次使用与「恢复出厂示例」：

| 内容 | 规格 |
| --- | --- |
| 领域 | 2 个：事业（W）、健康（H） |
| 目标 | 2 个：`O-W1`、`O-H1` |
| 关键结果 | 4 个，每个目标 2 个 |
| 任务 | 3 个：1 个循环任务、1 个关联关键结果的专项任务、1 个未关联关键结果的专项任务 |
| 复盘 | 无 |
| 版本与年份 | `dataVersion` 为 1，`defaultYear` 与 `years` 为当前年份 |

#### Scenario: 示例数据的可编辑性

- **WHEN** 用户基于示例数据操作
- **THEN** 示例中的领域、目标、关键结果与任务与用户自建数据完全等价，可自由编辑、删除，删除后不会被自动恢复

### Requirement: 快照有效性校验

系统 SHALL 只接受结构完整、引用一致的快照；校验在唯一的数据边界（读取 localStorage、导入备份）执行，通过后内部信任数据合法，不再做字段级兜底修正。校验项如下：

| 校验项 | 不满足时 |
| --- | --- |
| 存在 `areas` / `goals` / `projects` / `keyResults` / `tasks` / `years` 全部数组 | 无效 |
| `dataVersion` 等于当前版本（1） | 无效 |
| `defaultYear` 为整数且存在于 `years` 中 | 无效 |
| 领域 `letter` 为单个 A–Z 大写字母且领域间不重复 | 无效 |
| 目标的 `areaId` 存在于领域表 | 无效 |
| 关键结果的 `goalId` 存在于目标表 | 无效 |
| 任务的 `krId`、`projectId` 为空或存在于对应表 | 无效 |
| 状态、类型等枚举值合法 | 无效 |
| 循环任务的 `cycleRule` 存在且结构合法 | 无效 |
| 同一关键结果的复盘记录中不出现重复月份 | 无效 |

#### Scenario: 本地读取时无效

- **WHEN** 本地快照未通过任一校验项
- **THEN** 使用空快照启动

#### Scenario: 导入时无效

- **WHEN** 导入的备份未通过任一校验项
- **THEN** 提示导入失败，现有数据保持不变

### Requirement: 写回持久化

系统 SHALL 在每次数据变更（新增、修改、删除、导入、年份切换等）后立即将完整快照写回 localStorage。

#### Scenario: 变更后写回

- **WHEN** 任一数据变更操作修改了快照数据
- **THEN** 变更立即序列化写入 `workbench:v1`
- **AND** 写入失败仅输出警告，不中断用户操作

### Requirement: 活跃年份

系统 SHALL 维护 `activeYear` 表示当前操作的年份，默认为快照的 `defaultYear`；`activeYear` 为运行时状态，不写入快照。

#### Scenario: 初始 activeYear

- **WHEN** 应用启动时快照的 `defaultYear` 存在于 `years` 中
- **THEN** `activeYear` 为 `defaultYear`
- **AND** 否则为 `years` 中的最大值
