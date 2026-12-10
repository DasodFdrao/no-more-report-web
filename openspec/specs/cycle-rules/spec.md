# cycle-rules Specification

## Purpose

定义循环任务的周期规则（CycleRule）表示，以及"下一个到期日"与"今日是否到期"两类计算。支持五种频率，界面选项与频率值的对应关系为：每天 = daily、每周 = weekly（按自然周，每周执行一次，周几不限）、每周固定日 = weekdays、每月固定日 = monthly、每几天 = every_n_days。

> 数据有效性约定：周期规则的值均由前端控件产生（下拉、多选、数字输入、datepicker），系统内部信任数据合法，不做兜底修正；不符合结构的数据只可能在导入备份时出现，由导入校验统一拦截。

## Requirements

### Requirement: 周期规则结构

系统 SHALL 以 JSON 字符串形式将周期规则存储在任务的 `cycleRule` 字段中，结构包含：

- `freq`：频率，取值 daily / weekly / weekdays / monthly / every_n_days
- `weekdays`：数字数组，「每周固定日」选中的星期（1–7，周一为 1）
- `days`：数字数组，「每月固定日」选中的日期（1–31），特殊值 0 表示「每月最后一天」
- `interval`：数字，「每几天」的间隔天数，取值 1–1000
- `time`：字符串，可选的提醒时间

#### Scenario: 默认规则

- **WHEN** 需要一个默认周期规则（即界面默认的「每天」）
- **THEN** 规则为 `{ freq: 'daily', weekdays: [], days: [1], interval: 1, time: '' }`

#### Scenario: 起算日

- **WHEN** 创建循环任务
- **THEN** 起算日默认取创建日，用户可通过 datepicker 改选

#### Scenario: 必选项校验

- **WHEN** 频率为 weekdays 但未选择任何星期，或频率为 monthly 但未选择任何日期
- **THEN** 对应选项标红提示用户至少选择一项，不保存任务

### Requirement: 下一个到期日计算

系统 SHALL 按频率计算循环任务完成后的下一个到期日，结果为 `YYYY-MM-DD` 格式。

#### Scenario: daily

- **WHEN** 频率为 daily，从起算日起算
- **THEN** 下一个到期日为起算日 + 1 天

#### Scenario: weekly

- **WHEN** 频率为 weekly，从起算日起算
- **THEN** 下一个到期日为完成日所在自然周之后的第一个周一（如周二完成则下周一到期，周日完成则次日周一到期）

#### Scenario: weekdays

- **WHEN** 频率为 weekdays 且选定星期（1–7，周一为 1）
- **THEN** 从起算日起逐日向后查找（最多 7 步），返回第一个命中选定星期的日期

#### Scenario: monthly

- **WHEN** 频率为 monthly 且 `days` 为选中的每月固定日集合
- **THEN** 从起算日的次日起按日期顺序查找第一个匹配日，匹配日规则：日期为 `days` 中的值；`days` 含 0 时匹配当月最后一天

#### Scenario: monthly 选中小月不存在的日期

- **WHEN** 频率为 monthly 且只选择了 31 号，下一个计算月是 2 月
- **THEN** 该月不产生到期日，顺延到下一个包含 31 号的月份（系统不自动夹取到月末，需要每月月末执行时应选择「最后一天」）

#### Scenario: every_n_days

- **WHEN** 频率为 every_n_days 且 `interval` 为 N（1–1000）
- **THEN** 下一个到期日为起算日 + N 天

### Requirement: 今日到期判断

系统 SHALL 提供"循环任务今日是否到期"的判断，用于今日聚焦筛选。

#### Scenario: daily 每日到期

- **WHEN** 频率为 daily
- **THEN** 任何一天均视为到期

#### Scenario: weekdays 按星期匹配

- **WHEN** 频率为 weekdays 且今天为选定的星期
- **THEN** 视为到期

#### Scenario: monthly 按固定日匹配

- **WHEN** 频率为 monthly
- **THEN** 今天的日期在 `days` 中时视为到期
- **AND** `days` 含 0 且今天为当月最后一天时视为到期（如 2 月的 28/29 日）

#### Scenario: weekly 未完成时周内每日提醒

- **WHEN** 频率为 weekly 且本自然周尚未完成
- **THEN** 本周内任意一天均视为到期（周几完成不限，避免周内漏做）
- **AND** 完成后到期日跳至下一自然周的周一，本周内不再出现

#### Scenario: every_n_days 不参与今日匹配

- **WHEN** 频率为 every_n_days
- **THEN** 今日匹配始终返回 false（此类任务通过 dueDate 驱动）
