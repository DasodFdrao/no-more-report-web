# data-model-persistence Specification

## Purpose

定义 OKR 工作台的核心数据快照结构（OkrSnapshot）及其在浏览器 localStorage 中的持久化行为，包括读取失败回退、快照有效性校验与写回时机。该能力是所有业务功能的数据基础。

## Requirements

### Requirement: 快照数据结构

系统 SHALL 使用统一的 `OkrSnapshot` 结构描述全部业务数据，字段包括：

- `schemaVersion`（数字，当前为 2）
- `defaultYear`（数字，默认年份）
- `years`（数字数组，已存在的年份列表）
- `areas`（Area 数组：`id`、`name`、`letter`（编号代号）、`icon`、`color`）
- `goals`（Goal 数组：`id`、`year`、`area`、`code`、`name`）
- `projects`（Project 数组：`id`、`name`、`code`）
- `items`（Kr 数组，即 OKR 的关键结果）
- `tasks`（Task 数组）
- `reviews`（Review 数组）

#### Scenario: 合法快照的持久化格式

- **WHEN** 应用将数据写入 localStorage
- **THEN** 存储键为 `okr-workbench:v1`，内容为序列化后的完整 OkrSnapshot

#### Scenario: Kr 记录字段

- **WHEN** 一条 Kr 记录被创建或读取
- **THEN** 它包含 `id`、`year`、`name`、`area`、`goalId`、`goalName`、`krNo`、`status`、`progress`、`monthlyReview` 字段
- **AND** `status` 取值限于 `未开始 / 进行中 / 已完成 / 已取消`
- **AND** `progress` 为 0–100 的整数

#### Scenario: Task 记录字段

- **WHEN** 一条 Task 记录被创建或读取
- **THEN** 它包含 `id`、`no`、`title`、`project`、`projectCode`、`krId`、`status`、`progress`、`priority`、`dueDate`、`doneDate`、`note`、`type`、`cycleRule`、`checklist`、`lastCompletedAt` 字段
- **AND** `status` 取值限于 `未开始 / 进行中 / 已完成 / 已取消`
- **AND** `type` 取值限于 `专项任务 / 循环任务`
- **AND** `progress` 为 0–100 的整数，仅专项任务使用：含清单时由清单勾选比例推导，不含清单时由用户手动调整；循环任务不维护进度值

#### Scenario: Goal 记录字段

- **WHEN** 一条 Goal 记录被创建或读取
- **THEN** 它包含 `id`、`year`、`area`、`code`、`name` 字段
- **AND** `code` 符合 `O-<领域代号><序号>` 格式

#### Scenario: Project 记录字段

- **WHEN** 一条 Project 记录被创建或读取
- **THEN** 它包含 `id`、`name`、`code` 字段
- **AND** `code` 为 2–3 位大写字母

#### Scenario: Review 记录字段

- **WHEN** 一条 Review 记录被创建或读取
- **THEN** 它包含 `id`、`year`、`month`、`krId`、`goal`、`result`、`analysis`、`nextGoal`、`progress` 字段
- **AND** `progress` 为保存复盘时设定的 KR 进度（0–100），构成该 KR 的月度进度轨迹

### Requirement: 读取与回退

系统 SHALL 在启动时从 localStorage 读取快照；当读取失败或数据无效时 SHALL 回退到内置 seed 数据。

#### Scenario: localStorage 中存在合法快照

- **WHEN** localStorage 中存在键 `okr-workbench:v1` 且内容可解析为合法快照
- **THEN** 应用使用该快照作为初始数据

#### Scenario: localStorage 数据损坏

- **WHEN** localStorage 中的数据无法解析，或快照未通过有效性校验
- **THEN** 应用回退使用内置 seed 数据，并输出警告日志，不抛出错误中断应用

#### Scenario: 无 localStorage 环境

- **WHEN** 运行环境中不存在 localStorage（如 SSR 或测试环境）
- **THEN** 应用直接使用内置 seed 数据

### Requirement: 快照有效性校验

系统 SHALL 只接受结构完整、引用一致的快照；校验在唯一的数据边界（读取 localStorage、导入备份）执行，通过后内部信任数据合法，不再做字段级兜底修正。

#### Scenario: 结构完整性

- **WHEN** 快照缺少 `areas` / `goals` / `projects` / `items` / `tasks` 任一必需数组
- **THEN** 该快照视为无效

#### Scenario: 领域引用完整性

- **WHEN** 快照中任一 KR 或目标的 `area` 名称在领域表中不存在
- **THEN** 该快照视为无效

#### Scenario: 无效快照的处理

- **WHEN** 本地读取时快照无效
- **THEN** 回退使用内置 seed 数据
- **AND** 导入备份时快照无效，则提示导入失败且现有数据保持不变

### Requirement: 字段语义与引用关系

系统 SHALL 按下列语义解释各实体字段，并维护引用一致性。

**Area**：`id` 唯一标识；`name` 领域名称（KR/目标通过名称引用）；`letter` 编号代号，用于目标编号；`icon` / `color` 展示样式。

**Goal**：`id` 唯一标识（KR 通过 `goalId` 引用）；`year` 所属年份；`area` 所属领域名称；`code` 目标编号（如 `O-E1`，由领域代号与序号派生）；`name` 目标名称。

**Project**：`id` 唯一标识；`name` 项目名称；`code` 项目代号（2–3 位大写字母，任务编号前缀）。

**Kr**：`id` 唯一标识；`year` 所属年份；`name` 名称；`area` 所属领域名称；`goalId` 所属目标（必填）；`goalName` 目标名称的冗余副本，随目标改名同步；`krNo` 编号（由目标编号派生，用户不可编辑）；`status` 状态；`progress` 进度（仅由月度复盘写入）；`monthlyReview` 当月复盘是否已填写结果。

**Task**：`id` 唯一标识；`no` 任务编号；`title` 标题；`project` 项目名称的冗余副本、`projectCode` 项目代号副本（随项目改名/改代号同步）；`krId` 关联 KR（可为空，空即临时任务）；`status` 状态；`progress` 进度（仅专项任务）；`priority` 优先级；`dueDate` 到期日；`doneDate` 完成日；`note` 备注；`type` 类型；`cycleRule` 周期规则（仅循环任务）；`checklist` 清单（仅专项任务）；`lastCompletedAt` 循环任务最近一次完成日。

**Review**：`id` 唯一标识；`year` / `month` 复盘年月；`krId` 所属 KR；`goal` 当月目标；`result` 结果；`analysis` 分析；`nextGoal` 下月目标；`progress` 当月保存的 KR 进度。

**引用与删除行为**

| 引用方 | 被引用方 | 被引用方删除时 |
| --- | --- | --- |
| Kr.area / Goal.area | Area.name | 阻止删除 |
| Kr.goalId | Goal.id | 确认后级联删除其下 KR |
| Task.krId | Kr.id | 置空，任务保留 |
| Task.project / projectCode | Project | 阻止删除 |
| Review.krId | Kr.id | 复盘记录一并删除 |

#### Scenario: 改名同步冗余字段

- **WHEN** 某目标或项目被重命名
- **THEN** 引用它的 KR 的 `goalName`，或任务的 `project` / `projectCode` 同步更新，不出现两处显示不一致

#### Scenario: 删除顺序约束

- **WHEN** 用户删除一个仍被其他数据引用的领域或项目
- **THEN** 操作被阻止，必须先解除引用

### Requirement: 写回持久化

系统 SHALL 在每次数据变更（新增、修改、删除、导入、年份切换等）后立即将完整快照写回 localStorage。

#### Scenario: 变更后写回

- **WHEN** 任一 store action 修改了快照数据
- **THEN** 变更立即序列化写入 `okr-workbench:v1`
- **AND** 写入失败仅输出警告，不中断用户操作

### Requirement: 活跃年份

系统 SHALL 维护 `activeYear` 表示当前操作的年份，默认为快照的 `defaultYear`。

#### Scenario: 初始 activeYear

- **WHEN** 应用启动时快照的 `defaultYear` 存在于 `years` 中
- **THEN** `activeYear` 为 `defaultYear`
- **AND** 否则为 `years` 中的最大值
