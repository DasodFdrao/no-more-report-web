# 工作台（本地版）

> **本项目是 Vibe Coding 的产物**：规格、代码、测试与文档均由人与 AI 协作完成（但项目中使用的卡片样式为本人类设计），采用 OpenSpec 规格驱动开发；定位为个人本地工具，无后端、无账号体系、不联网同步。

## 在线体验

无需安装 Node.js 或 pnpm，直接在浏览器打开：[工作台（本地版）](https://DasodFdrao.github.io/no-more-report-web/)。数据仍保存在你自己的浏览器 `localStorage` 中，不会上传。

## 项目简介

一个**本地优先（local-first）的个人 OKR 工作台**：纯前端应用，无后端、无登录、无账号体系。所有数据保存在当前浏览器的 `localStorage` 中，刷新和重开浏览器后仍然存在；不上传、不联网同步。打开页面即可使用，适合个人做目标、项目、任务与月度复盘管理。

浏览器标签页标题为「工作台（本地版）」，界面中文文案集中在 `src/i18n/zh-CN.ts`。

## 核心功能

应用有四个页面（hash 路由）：

| 页面 | 路由 | 能做什么 |
| --- | --- | --- |
| 今日聚焦 | `#/focus` | 汇总今天到期与逾期的未完成任务，区分专项任务与循环任务；月末最后两天显示待复盘 / 待定下月目标的提醒 |
| 任务看板 | `#/task` | 按状态分列管理任务，支持按领域 / 项目 / 关键结果筛选；任务含优先级、截止日期、清单、进度等字段 |
| OKR一览（总览） | `#/okr` | 按年份查看总体进度、领域进度、进行中重点、任务完成与待复盘统计；支持年份切换 |
| 数据管理 | `#/data` | 导出 / 导入 JSON 备份、恢复初始数据、清空数据、领域增删改与样式设置 |

管理层次为：**领域 → 目标 → 关键结果 → 项目 → 任务 → 月度复盘**。关键结果支持状态流转与本月复盘标记，进度在保存月度复盘时设置；任务的清单勾选会按已完成比例更新该任务自身的进度。

任务分两类：

- **专项任务**：一次性任务，支持任务清单与三态状态流转。
- **循环任务**：支持每天、每周固定日、每月固定日、每 N 天等频率；不设到期日，以起算日与周期规则判断今日是否命中，完成只刷新为「未开始」并记录最近完成日（每月 31 号在小月不命中，不夹取到月末）。

数据可**导出为 JSON 备份**并重新导入；导入时会严格校验备份格式，无效文件会被拒绝，不会改写数据内容。

## 技术栈

- Vue 3 + TypeScript
- Pinia（状态管理）、Vue Router（hash 路由）
- Vuetify 3（UI 组件）、vue-i18n（中文文案）
- Vite（构建）、Vitest（测试）
- 包管理器：pnpm（见 `package.json` 的 `packageManager` 字段）

## 快速开始

只想直接使用的话，用上面的[在线体验](https://DasodFdrao.github.io/no-more-report-web/)即可，无需安装任何工具。想在本地运行或二次开发，需要 Node.js 与 pnpm：

```bash
pnpm install     # 安装依赖
pnpm dev         # 启动开发服务器
```

生产构建与本地预览：

```bash
pnpm build       # 类型检查 + 构建，产物在 dist/
pnpm preview     # 本地预览构建产物
```

### 一键启动脚本

`quickstart/` 下提供各平台的快速启动脚本，免记命令：

| 平台 | 脚本 | 运行方式 |
| --- | --- | --- |
| macOS | `quickstart/macos/start.command` | Finder 双击，或 `./quickstart/macos/start.command` |
| Windows | `quickstart/windows/start.bat` | 双击，或 `start.bat` |
| Linux | `quickstart/linux/start.sh` | `./quickstart/linux/start.sh` |

脚本会自动检查依赖、按需构建、启动服务并打开浏览器，支持以下可选参数：

- `--dev`：启动开发服务器（默认预览生产构建产物）
- `--no-open`：不自动打开浏览器
- `--help`：查看用法

所有脚本统一使用 **5173 端口**：浏览器 `localStorage` 按 origin 隔离，端口变动会导致看不到原有数据；服务已在运行时再次执行会直接打开浏览器。根目录的 `start-workbench.command` 是 macOS 脚本的兼容入口，效果相同。

## 测试与校验

```bash
pnpm test        # Vitest 运行测试套件
pnpm typecheck   # vue-tsc 类型检查
```

## 数据存储说明

- 数据保存在**当前浏览器**的 `localStorage`，键名为 `workbench:v1`。
- 数据**只在当前浏览器、当前站点**可见：换浏览器、换设备、使用隐私窗口都不会同步。
- **清空浏览器数据 / 站点数据会丢失所有记录且不可恢复**。
- 建议定期在「数据管理」页点击**导出 JSON 备份**并妥善保存；迁移或重装浏览器前先导出，之后用**导入 JSON 备份**恢复。
- **从旧版本升级**：不读取旧存储键 `okr-workbench:v1`，旧结构备份因校验失败会被拒绝；升级后需重新录入，或导入本版本格式的新备份（不提供自动迁移）。

## 项目结构

```text
no-more-report-web/
├── src/
│   ├── components/     # 可复用 Vue 组件（卡片、编辑器、弹窗等）
│   ├── composables/    # 组合式函数（如 toast）
│   ├── data/           # 初始示例数据 seed.json
│   ├── i18n/           # 中文语言包与标签
│   ├── plugins/        # Vuetify 配置
│   ├── router/         # hash 路由定义
│   ├── stores/         # Pinia 状态与核心业务逻辑（okr.ts）
│   ├── styles/         # 全局样式
│   ├── utils/          # 日期、循环规则、校验、项目代号等工具函数
│   ├── views/          # 四个页面组件
│   ├── App.vue
│   ├── main.ts
│   └── types.ts        # 领域模型类型定义
├── tests/              # Vitest 测试
├── docs/               # 开发约定与测试文档
├── openspec/           # OpenSpec 规格与变更记录
├── quickstart/         # 各平台一键启动脚本
├── workbench-agent-import/  # 随附 Skill 与本地导入数据（import-data/ 已忽略）
├── index.html
├── vite.config.ts
└── package.json
```

## 开源规格说明

项目采用 spec-driven 方式开发：`openspec/specs/` 下有 14 份能力规格（page-structure、navigation-i18n、data-model-persistence、area-management、goal-management、kr-management、project-management、task-management、task-board、cycle-rules、daily-board、monthly-review、data-management、okr-board 等），`openspec/config.yaml` 约定规格语言为 zh-CN。字段名以 `openspec/specs/data-model-persistence/spec.md` 为唯一真源。

## 随附 Skill：自然语言 / 文件转导入 JSON

仓库附带 `workbench-agent-import/import-skill/workbench-json-import/`，可把自然语言描述或 CSV、Markdown、Excel、JSON 等文件转换成「工作台（本地版）」可直接导入的 JSON 备份。

该 Skill 以通用的 Agent Skill 形式组织（`SKILL.md` + `references/` + `scripts/`），不绑定特定工具：可将其放入所用 AI 编程工具的项目技能目录，也可直接把 `SKILL.md` 交给自己的 AI 助手阅读后按其中流程执行（例如「把这份 CSV 转成工作台导入 JSON」）。Skill 内含 `references/schema.md`、`references/examples.md` 与零依赖校验脚本 `scripts/validate_snapshot.py`，脚本也可单独运行以校验生成的备份：

```bash
python3 workbench-agent-import/import-skill/workbench-json-import/scripts/validate_snapshot.py <生成的JSON路径>
```

注意：工作台导入是**全量替换**，生成新备份前请先从「数据管理 → 导出 JSON 备份」取得当前数据作为基线；Skill 只生成 JSON 文件，仍需手动在「数据管理 → 导入 JSON 备份」中导入。含个人数据的生成文件默认落在 `workbench-agent-import/import-data/`（已加入 `.gitignore`，不随仓库公开）。

## 许可证

[MIT](./LICENSE) © 2026 wushuangmei。详见 [LICENSE](./LICENSE)。
