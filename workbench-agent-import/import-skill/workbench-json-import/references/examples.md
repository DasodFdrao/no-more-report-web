# 映射与输出示例

## 1. 空快照（仅当用户明确「从零开始」）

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

## 2. 自然语言 → 实体映射示例

输入：

> 今年事业领域下有个目标「完成年度核心项目」，对应关键结果「发布 3 个应用」。项目「读书App」代号 RD，有个专项任务「完成登录页」，下周五到期，关联这个关键结果，清单有两项：设计稿、联调。另外每天喝水 2L 作为循环任务。

映射结论：

| 原始表述 | 实体 | 关键字段 |
| --- | --- | --- |
| 事业 | Area | 基线已存在则复用 `area-work`；否则新建 `letter: "W"`、池内 icon/color |
| 完成年度核心项目 | Goal | 基线已存在 `O-W1` 则复用 id/code；否则按同领域最大序号 +1 |
| 发布 3 个应用 | KeyResult | `goalId` 指向上述 Goal，`code: "<Goal.code>-KR1"`，`status: "未开始"`，`progress: 0`，`monthlyReview: false`，`reviews: []` |
| 读书App / RD | Project | `code: "RD"`（2–3 位大写字母），若基线已有 RD 则复用 |
| 完成登录页 / 下周五到期 | Task | `type: "专项任务"`，`projectId` 指向 RD，`krId` 指向上述 KR，`dueDate` 换算为具体 `YYYY-MM-DD`，`code: "RD-001"` |
| 两项清单 | Task.checklist | `[{"text":"设计稿","done":false},{"text":"联调","done":false}]`，`progress: 0` |
| 每天喝水 2L | Task | `type: "循环任务"`，`cycleRule.freq: "daily"`，`startDate` 默认当天，`dueDate: ""`，`progress: 0`，`status: "未开始"`，`checklist: []` |

如果「下周五」对应的具体日期、或该任务是否关联关键结果不明确，先向用户确认，不自行假定。

## 3. CSV / 表格 → 任务映射示例

输入 CSV：

```csv
项目代号,任务标题,类型,截止日期,优先级,备注
RD,完成登录页,专项任务,2026-12-31,🌟🌟🌟🌟,含联调
,每周整理周报,循环任务,,🌟🌟,每周五
```

处理要点：

- `项目代号` 按 `projects[].code` 查 id；查不到时反问用户是新建项目还是留空，不编造代号。
- `类型` 只接受 `专项任务` / `循环任务`；表中「每周五」对应 `cycleRule: {"freq":"weekdays","weekdays":[5],"days":[1],"interval":1,"time":""}`，`startDate` 取当天，`dueDate: ""`。
- `code` 由项目前缀 + 基线最大序号 +1 生成，不从 CSV 照抄（除非用户明确要求保留原编号且无冲突）。

## 4. 基线合并追加片段示例

基线已有 `areas: [area-work]`、`goals: [O-W1]`、`tasks: [T-001]`，追加一条无项目专项任务时，只需在 `tasks` 末尾追加：

```json
{
  "id": "task-8f3c1d9a2b4e4f6b8a1c0d2e3f4a5b6c",
  "code": "T-002",
  "title": "整理周报",
  "projectId": "",
  "krId": "",
  "status": "未开始",
  "progress": 0,
  "priority": "🌟🌟🌟",
  "startDate": "",
  "dueDate": "2026-12-31",
  "doneDate": "",
  "note": "",
  "type": "专项任务",
  "cycleRule": null,
  "checklist": [],
  "lastCompletedAt": ""
}
```

其余基线字段原样保留，完整写回输出文件。

## 5. 复盘写入示例

```json
{
  "id": "kr-1a2b3c4d5e6f4a7b8c9d0e1f2a3b4c5d",
  "year": 2026,
  "name": "发布 3 个应用",
  "goalId": "goal-work-1",
  "code": "O-W1-KR1",
  "status": "进行中",
  "progress": 40,
  "monthlyReview": true,
  "reviews": [
    {
      "id": "review-0a1b2c3d4e5f4a6b8c9d0e1f2a3b4c5d",
      "year": 2026,
      "month": 12,
      "goal": "完成第一个可用版本",
      "result": "已发布 1 个应用",
      "analysis": "剩余两个排期到下季度",
      "progress": 40
    }
  ]
}
```

`monthlyReview` 由导入时按当前自然月重算，但按上述口径填写可保证语义一致；`progress` 与最后一条复盘保持一致。

## 6. 从 Obsidian Markdown 库转换时的常见坑

- `.base` 文件是 Bases 视图配置，只用来确认属性名（如 `goal-id`、`project`、`due`），不是数据源；真实数据在正文 Markdown 的 YAML frontmatter 与表格中。
- 解析 frontmatter 的空值时用 `[ \t]*` 而非 `\s*`，否则 `due:` 为空会跨行吞掉下一行的 `project: ...`。
- **忠实原文优先于「精简噪声」**：逐月表格只要一行中至少有一列写了内容（哪怕是 `/`、`×`、`未开始`、`暂缓`、`未安排`），就按原文照录，不筛选行、不替换 `/` 或 `<br>`；只有三列全空的整行才跳过。用户明确纠正过：「按照我原来写的什么就录入什么」。数值 `0` 亦为有效内容。
- 双链 `[[O-W1-KR1：名称]]` 可能带年份路径前缀；跨年存在同名/同编号 KR 时，优先按链接中的年份路径匹配，否则按上下文年份匹配。
- 只取「## 清单」小节的 `- [ ]` / `- [x]` 条目，排除「## 子任务」里的模板占位 `- [ ] [[子任务笔记]]`；空白清单项直接丢弃。

