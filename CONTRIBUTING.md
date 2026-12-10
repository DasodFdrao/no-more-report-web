# 贡献指南

本项目是纯前端、本地优先的个人工作台，以 GitHub 源码形式开源，不发布 npm 包（`package.json` 保持 `private: true`）。

## 开发环境

使用 pnpm（版本以 `package.json` 的 `packageManager` 字段为准）：

```bash
pnpm install
pnpm dev
```

## 代码约定

- 命名风格与目录组织：统一 camelCase，集合用复数、单条实体用单数，实体类型名用 PascalCase。
- **字段名的唯一真源**是 [`openspec/specs/data-model-persistence/spec.md`](openspec/specs/data-model-persistence/spec.md)；变更字段时先改规格，再改代码与测试，并同步 conventions 速查表。
- 界面中文术语以规格为准（领域、目标、关键结果、项目、任务、复盘），文案集中在 `src/i18n/zh-CN.ts`。

## 规格先行（OpenSpec）

项目采用 spec-driven 开发：

1. 新功能或行为变更先在 `openspec/` 中提出变更并更新相关 `openspec/specs/<capability>/spec.md`。
2. 规格中结构不兼容的变更需递增快照的 `dataVersion` 并说明该版本。
3. 规格确认后再实现代码与测试；规格目录使用 kebab-case（OpenSpec 要求）。

## 提交前检查

```bash
pnpm test
pnpm typecheck
pnpm build
openspec validate --all
```

变更说明请写清意图，并关联对应的规格或测试用例；若涉及界面行为，请说明在真实浏览器中的验证方式。
