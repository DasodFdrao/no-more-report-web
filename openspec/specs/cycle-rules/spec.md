# cycle-rules Specification

## Purpose

定义循环任务的周期规则表示，以及「今日是否到期」的判断规则。支持五种频率，界面选项与频率值的对应关系为：每天 = daily、每周 = weekly（按自然周，每周执行一次，周几不限）、每周固定日 = weekdays、每月固定日 = monthly、每几天 = every_n_days。

> 数据有效性约定：周期规则的值均由前端控件产生（下拉、多选、数字输入、日期选择器），系统内部信任数据合法，不做兜底修正；不符合结构的数据只可能在导入备份时出现，由导入校验统一拦截。

## Requirements

### Requirement: 周期规则结构

系统 SHALL 将周期规则存储在任务的 `cycleRule` 字段中，结构包含：

- `freq`：频率，取值 daily / weekly / weekdays / monthly / every_n_days
- `weekdays`：数字数组，「每周固定日」选中的星期（1–7，周一为 1）
- `days`：数字数组，「每月固定日」选中的日期（1–31），特殊值 0 表示「每月最后一天」
- `interval`：数字，「每几天」的间隔天数，取值 1–1000
- `time`：字符串，可选的提醒时间

#### Scenario: 默认规则

- **WHEN** 需要一个默认周期规则（即界面默认的「每天」）
- **THEN** 频率为 daily、星期选项为空、日期选项为 1 号、间隔为 1 天、提醒时间为空

#### Scenario: 起算日

- **WHEN** 创建循环任务
- **THEN** 起算日默认取创建日，用户可通过 日期选择器 改选

#### Scenario: 必选项校验

- **WHEN** 频率为 weekdays 但未选择任何星期，或频率为 monthly 但未选择任何日期
- **THEN** 对应选项标红提示用户至少选择一项，不保存任务

### Requirement: 今日到期判断

系统 SHALL 提供「循环任务今日是否到期」的判断，用于今日聚焦筛选。判断以任务的起算日为基准，早于起算日的日期不命中；最近完成日等于今天的日期视为已完成、不再命中。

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

#### Scenario: monthly 选中小月不存在的日期

- **WHEN** 频率为 monthly 且只选择了 31 号，当月为 2 月
- **THEN** 该月没有任何一天命中（不自动夹取到月末；需要每月月末执行时应选择「最后一天」）

#### Scenario: weekly 未完成时周内每日提醒

- **WHEN** 频率为 weekly 且本自然周尚未完成
- **THEN** 本周内任意一天均视为到期（周几完成不限，避免周内漏做）
- **AND** 完成后到期日跳至下一自然周的周一，本周内不再出现

#### Scenario: every_n_days 按起算日间隔匹配

- **WHEN** 频率为 every_n_days，起算日为 startDate、间隔为 N
- **THEN** 今天与起算日相差天数为 N 的整数倍时视为到期，否则不命中
- **AND** 当天已完成的记录视为已完成、不再命中；起算日不因完成而改变，下一次命中仍按起算日与间隔推算
