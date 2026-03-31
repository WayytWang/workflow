# 项目目标

整合 OpenSpec 工作流与 Superpowers skill 体系，形成统一的开发工作流。

## 背景

当前项目 `.claude/skills/` 下有两套 skill：
- `openspec-*`：结构化变更流程（变更管理、制品创建、规范同步）
- `superpowers-*`：智能辅助 skill（调试、计划、TDD、并行 agent 等）

目标是在一个项目中同时使用两套流程，避免跨项目切换，提升效率。

## 进度

- [x] 将用户目录下的 superpowers skills 拷贝到项目 `.claude/skills/`（以 `superpowers-` 前缀命名）
- [ ] 整合两套 skill 的触发关系
- [ ] 配置 CLAUDE.md / hooks
- [ ] 创建融合两套流程的新 skill（如有必要）
