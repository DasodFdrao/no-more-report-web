# okr-board Specification

## Purpose

定义 OKR 总览页（okr-board）的聚合统计规则：整体进度、领域统计、目标分组、进行中聚焦列表、任务完成统计与待复盘数量。所有统计按活跃年份的 KR 计算。

## Requirements

### Requirement: 年度 KR 统计

系统 SHALL 按指定年份统计 KR 总数、已完成数、进行中数与整体进度。

#### Scenario: 整体进度

- **WHEN** 某年份有 3 条 KR，进度分别为 20、40、90
- **THEN** 整体进度为 round((20+40+90)/3) = 50

#### Scenario: 无 KR 的年份

- **WHEN** 某年份没有任何 KR
- **THEN** 整体进度为 0，总数、已完成数、进行中数均为 0

### Requirement: 领域统计

系统 SHALL 为每个领域输出统计：KR 总数、已完成数、进行中数、平均进度。

#### Scenario: 领域平均进度

- **WHEN** 领域「事业」下当年有 2 条 KR，进度分别为 50 和 100
- **THEN** 该领域统计为 total=2、done 按状态统计、active 按状态统计、progress=75
- **AND** 领域下当年无 KR 时 progress 为 0
- **AND** 统计覆盖领域表中所有领域（含当年无 KR 的领域）

### Requirement: 目标分组

系统 SHALL 将当年 KR 按所属目标分组展示，分组按目标编号排序，标题含目标编号与名称。

#### Scenario: 按目标分组

- **WHEN** 当年 KR 分别属于目标 `O-W1`、`O-W2`、`O-E1`
- **THEN** 生成 3 个分组，按目标编号字符串升序排列：`O-E1` → `O-W1` → `O-W2`
- **AND** 每个分组包含目标编号、目标名称、领域、KR 数量与 KR 列表

### Requirement: 进行中聚焦列表

系统 SHALL 展示进行中 KR 的前 6 条作为活跃聚焦，按进度从高到低排序。

#### Scenario: 聚焦列表

- **WHEN** 当年有 8 条进行中 KR，进度各异
- **THEN** 活跃聚焦仅包含进度最高的 6 条
- **AND** 非进行中状态（未开始/已完成/已取消）的 KR 不出现在列表中

### Requirement: 任务完成统计

系统 SHALL 统计当年的任务总数与已完成数，统计范围为「无 KR 关联的临时任务 + 关联了当年 KR 的任务」。

#### Scenario: 统计范围

- **WHEN** 当年 KR 关联了 5 条任务，另有 2 条临时任务，且其中共 3 条已完成
- **THEN** taskTotal=7、taskDone=3
- **AND** 关联到其他年份 KR 的任务不计入

### Requirement: 待复盘统计

系统 SHALL 统计当年 `monthlyReview` 标记为 false 的 KR 数量作为待复盘数。

#### Scenario: 待复盘数量

- **WHEN** 当年 10 条 KR 中有 4 条未标记月度复盘
- **THEN** reviewPending = 4

### Requirement: 页面结构与操作

页面 SHALL 按以下结构组织：

- 顶部：年份切换、整体统计（整体进度、KR 总数、已完成数、进行中数、待复盘数、任务完成数）
- 中部：各领域统计卡片（领域名、KR 数、平均进度）
- 主体：按目标分组的目标区块，内含 KR 卡片（显示目标编号与名称、KR 编号、KR 名称、状态、进度、关联任务数）
- 新建 KR 入口

KR 卡片 SHALL 提供编辑、删除、查看关联任务、打开月度复盘四个操作入口。

#### Scenario: 查看关联任务

- **WHEN** 用户点击某 KR 卡片的「查看关联任务」
- **THEN** 跳转到任务看板，并预置筛选条件为该 KR

#### Scenario: 空态

- **WHEN** 当年没有任何 KR
- **THEN** 主体区域显示空态提示并引导新建 KR
- **AND** 点击新建时按新增 KR 的前置条件校验（无领域或无目标则提示先创建）
