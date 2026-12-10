# navigation-i18n Specification

## Purpose

定义应用的页面路由结构与界面语言规则。应用为单页应用（SPA），使用 hash 路由，包含四个主页面；界面文案以中文（zh-CN）为主，通过 vue-i18n 管理。

## Requirements

### Requirement: 路由结构

系统 SHALL 使用 hash 模式路由，提供四个页面：

- `/focus`：今日聚焦（默认页）
- `/dashboard`：OKR 总览
- `/tasks`：任务看板
- `/data`：数据管理

#### Scenario: 根路径重定向

- **WHEN** 用户访问 `/`
- **THEN** 重定向到 `/focus`

#### Scenario: 页面切换滚动复位

- **WHEN** 用户切换路由
- **THEN** 页面滚动位置重置到顶部

### Requirement: 页面标题

系统 SHALL 为每个路由定义中文标题：今日聚焦、OKR 总览、任务看板、数据管理。

#### Scenario: 标题元信息

- **WHEN** 渲染某个页面
- **THEN** 路由 meta 中携带对应的中文标题

### Requirement: 界面语言

系统 SHALL 以中文（zh-CN）为默认界面语言，文案通过 vue-i18n 的集中标签表管理，支持按领域词汇（KR、目标、任务、复盘、领域等）统一取词。

#### Scenario: 文案取词

- **WHEN** 界面渲染按钮、提示、对话框等文案
- **THEN** 通过 i18n 标签表取词，不在组件内硬编码散落文案
