# monthly-review Specification

## Purpose

定义月度复盘（Review）记录的管理规则：按「年份 + 月份 + KR」维度保存与更新复盘内容（结果、分析、下月目标），以及查询与删除。复盘是 KR 进度的唯一调整入口，复盘记录将年份加入 years 列表。

## Requirements

### Requirement: 保存复盘记录

系统 SHALL 以（year, month, krId）三元组为唯一键保存复盘记录；已存在则更新，不存在则新建。保存时 SHALL 联动维护该 KR 的月度复盘标记与进度。

#### Scenario: 新建复盘

- **WHEN** 用户为某 KR 保存 2026 年 11 月的复盘，此前无该月记录
- **THEN** 新建一条 Review 记录，`id` 自动生成，`nextGoal` 缺省为空字符串
- **AND** 该年份被加入 `years` 列表并持久化

#### Scenario: 更新已有复盘

- **WHEN** 用户再次保存同一年份、月份、KR 的复盘
- **THEN** 仅更新原记录的 `goal`、`result`、`analysis`、`nextGoal`、`progress`，不产生重复记录

#### Scenario: 结果非空时自动标记

- **WHEN** 用户保存某 KR 当月的复盘且结果（`result`）非空
- **THEN** 该 KR 的 `monthlyReview` 标记为 true，并持久化

#### Scenario: 结果清空时重置标记

- **WHEN** 已标记 `monthlyReview` 为 true 的 KR，其当月复盘记录的结果被修改为空字符串
- **THEN** 该 KR 的 `monthlyReview` 重置为 false，并持久化

### Requirement: 复盘时调整 KR 进度

系统 SHALL 在复盘表单中提供 KR 进度输入。保存复盘时，该进度 SHALL 同时写入复盘记录的 `progress` 字段（形成月度进度轨迹）并更新该 KR 的 `progress`。这是 KR 进度的唯一修改入口：任务完成情况、KR 编辑等其他途径 SHALL NOT 修改 KR 进度。

#### Scenario: 复盘中设置进度

- **WHEN** 用户在复盘表单中为 KR 填写进度（如 60）并保存
- **THEN** 当月复盘记录的 `progress` 记录为 60
- **AND** 该 KR 的 `progress` 更新为 60，并持久化

#### Scenario: 查看月度进度轨迹

- **WHEN** 用户查看某 KR 的复盘列表（按月份升序）
- **THEN** 每条复盘记录显示当月保存的进度，形成该 KR 的月度进度轨迹

#### Scenario: 进度夹取

- **WHEN** 用户填写的进度超出 0–100（如 150、-20）或不是数字
- **THEN** 进度分别按 100、0、0 保存

#### Scenario: 未填写进度

- **WHEN** 用户保存复盘时未填写进度
- **THEN** 该 KR 的 `progress` 保持原值不变，当月复盘记录的 `progress` 为空

### Requirement: 查询复盘记录

系统 SHALL 支持按年份与 KR 查询复盘记录，按月份升序排列。

#### Scenario: 列表查询

- **WHEN** 查询某 KR 在 2026 年的复盘记录，存在 11 月与 12 月两条
- **THEN** 返回按月份升序的两条记录

### Requirement: 已复盘计数

系统 SHALL 支持统计某 KR 某年中 `result` 非空的复盘记录数。

#### Scenario: 计数

- **WHEN** 某 KR 有 3 条复盘记录，其中 1 条 `result` 为空
- **THEN** 已复盘计数为 2

### Requirement: 删除复盘记录

系统 SHALL 支持按 id 删除复盘记录。

#### Scenario: 删除

- **WHEN** 用户删除某条复盘记录
- **THEN** 该记录从列表移除并持久化，不影响 KR 与任务数据
