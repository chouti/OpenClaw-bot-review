---
title: Agent Workspace 文件浏览器
type: feat
status: active
date: 2026-04-21
---

# Agent Workspace 文件浏览器

## Overview

为 Dashboard 添加 Agent Workspace 文件浏览功能。用户点击 Agent Card 后跳转到独立页面 `/workspace/[agentId]`，展示该 Agent 对应 workspace 目录的完整文件结构，支持子目录浏览。

## Problem Frame

当前 Dashboard 展示了 Agent 的基本信息、会话状态、平台绑定等，但无法直观查看每个 Agent workspace 中的文件。用户需要手动到文件系统中浏览，不够便捷。

## Requirements Trace

- R1. 在 Agent Card 上添加可点击入口，跳转到 Workspace 文件浏览页面
- R2. 新页面路径为 `/workspace/[agentId]`，展示该 Agent 的 workspace 文件列表
- R3. 支持子目录导航（点击文件夹进入子目录）
- R4. 显示文件/文件夹的基本信息（名称、大小、修改时间）
- R5. 支持返回上级目录和面包屑导航
- R6. 保持与现有 UI 风格一致（深色/浅色主题适配）

## Scope Boundaries

- 只读浏览，不支持文件上传、删除、编辑
- 不显示文件内容预览（仅列表）
- 软链接处理方式：显示为普通文件/文件夹，不循环解析

## Context & Research

### Relevant Code and Patterns

- **Agent Card 组件**: `app/components/agent-card.tsx` - 需要添加跳转入口
- **配置 API**: `app/api/config/route.ts` - 已包含 Agent workspace 路径解析逻辑
- **页面路由**: 现有页面如 `app/sessions/page.tsx`、`app/models/page.tsx` 可作为参考
- **API 路由模式**: `app/api/*` 下的路由使用 Next.js App Router 模式
- **i18n**: `lib/i18n.tsx` 提供翻译函数 `useTranslation`
- **主题**: 通过 CSS 变量 `var(--card)`、`var(--text)` 等适配主题

### Agent Workspace 路径解析

从 `openclaw.json` 配置中读取：
- `agents.defaults.workspace` - 默认 workspace 路径
- `agents.list[].workspace` - 特定 Agent 的 workspace 路径
- 回退到 `~/.openclaw/workspace` 或 `~/.openclaw/agents/{agentId}/agent`

## Key Technical Decisions

1. **API 设计**: 创建 `GET /api/workspace/[agentId]?path=` 路由，返回指定路径下的文件列表
2. **路径安全**: 严格限制访问范围在 Agent workspace 目录内，防止目录遍历攻击
3. **状态管理**: 使用 URL query 参数 `?path=` 记录当前目录，支持浏览器前进/后退
4. **组件结构**: 
   - 页面组件: `app/workspace/[agentId]/page.tsx`
   - 文件列表组件: `app/components/workspace-file-list.tsx`（复用）

## Implementation Units

- [ ] **Unit 1: 创建 Workspace API 路由**

**Goal:** 提供安全的文件列表 API，支持指定 Agent 和子目录

**Requirements:** R2, R3, R4

**Dependencies:** None

**Files:**
- Create: `app/api/workspace/[agentId]/route.ts`

**Approach:**
- 读取 `openclaw.json` 获取 Agent workspace 路径
- 验证 `path` query 参数，确保不超出 workspace 范围（使用 `path.resolve` + `startsWith` 校验）
- 使用 `fs.readdirSync` + `fs.statSync` 读取目录内容
- 返回 JSON: `{ files: [{ name, type: 'file'|'directory', size, mtime }] }`
- 错误处理：Agent 不存在、路径越界、目录不存在

**Patterns to follow:**
- 参考 `app/api/config/route.ts` 的 `OPENCLAW_HOME` 和配置读取逻辑
- 参考 `app/api/sessions/[agentId]/route.ts` 的动态路由参数处理

**Test scenarios:**
- Happy path: 正常读取 Agent workspace 根目录，返回文件列表
- Happy path: 读取子目录，返回子目录内容
- Edge case: 空目录返回空数组
- Error path: 访问不存在的 Agent，返回 404
- Error path: 路径越界（如 `../etc`），返回 403
- Error path: 访问文件而非目录，返回 400

**Verification:**
- API 返回正确的文件列表结构
- 路径越界请求被阻止
- 错误状态码符合预期

---

- [ ] **Unit 2: 创建 Workspace 文件浏览页面**

**Goal:** 实现 `/workspace/[agentId]` 页面，展示文件列表和导航

**Requirements:** R2, R3, R5, R6

**Dependencies:** Unit 1

**Files:**
- Create: `app/workspace/[agentId]/page.tsx`

**Approach:**
- 使用 Next.js App Router 动态路由 `[agentId]`
- 页面加载时调用 `/api/workspace/[agentId]` 获取根目录文件
- 使用 `useSearchParams` 读取 `?path=` 参数，支持子目录导航
- 文件列表展示：名称、类型图标、大小、修改时间
- 文件夹点击：更新 URL `?path=` 参数，重新加载列表
- 面包屑导航：根据 `path` 参数拆分，支持点击跳转
- "返回上级"按钮：计算上级目录路径
- 空状态：目录为空时显示提示

**Patterns to follow:**
- 参考 `app/sessions/page.tsx` 的页面结构和数据获取模式
- 参考 `app/components/agent-card.tsx` 的样式类名（Tailwind CSS）
- 使用 `useTranslation()` 进行国际化

**Test scenarios:**
- Happy path: 正常加载页面，显示文件列表
- Happy path: 点击文件夹，导航到子目录
- Happy path: 点击面包屑，返回上级目录
- Happy path: 点击"返回上级"按钮，返回上级目录
- Edge case: 空目录显示空状态提示
- Error path: API 错误时显示错误信息

**Verification:**
- 页面正确渲染文件列表
- 导航功能正常工作
- 主题切换时样式正确

---

- [ ] **Unit 3: 创建文件列表组件**

**Goal:** 抽取可复用的文件列表展示组件

**Requirements:** R4, R6

**Dependencies:** None

**Files:**
- Create: `app/components/workspace-file-list.tsx`

**Approach:**
- Props 接口: `{ files: FileItem[], currentPath: string, onNavigate: (path: string) => void }`
- 文件类型图标：文件夹 📁、文件 📄，可扩展更多类型
- 文件大小格式化：B、KB、MB、GB
- 时间格式化：相对时间（如 "2小时前"）或绝对时间
- 排序：文件夹在前，文件在后，按名称排序
- 交互：文件夹行可点击，文件行显示为普通文本

**Patterns to follow:**
- 参考 `app/components/agent-card.tsx` 的组件结构和样式
- 使用 Tailwind CSS 类名保持风格一致

**Test scenarios:**
- Happy path: 正确渲染混合文件和文件夹列表
- Happy path: 文件夹在前、文件在后的排序
- Happy path: 文件大小格式化正确（1024B = 1KB）
- Edge case: 空列表显示空状态

**Verification:**
- 组件正确渲染各种文件类型
- 点击文件夹触发导航回调

---

- [ ] **Unit 4: 在 Agent Card 添加入口**

**Goal:** 在 Agent Card 上添加跳转到 Workspace 页面的入口

**Requirements:** R1

**Dependencies:** Unit 2

**Files:**
- Modify: `app/components/agent-card.tsx`

**Approach:**
- 在 Agent Card 的合适位置（如底部操作区或标题栏）添加 📁 图标按钮
- 使用 Next.js `Link` 组件或 `router.push` 跳转
- 链接地址：`/workspace/${agent.id}`
- 添加 tooltip/hover 提示："Browse workspace"
- 确保在紧凑布局下也能正常显示

**Patterns to follow:**
- 参考 Agent Card 中已有的平台图标和链接样式
- 使用现有的 tooltip 实现模式

**Test scenarios:**
- Happy path: 点击图标正确跳转到 Workspace 页面
- Happy path: 鼠标悬停显示提示文字
- Edge case: 多个 Agent 的入口各自跳转到正确的页面

**Verification:**
- 图标显示正确
- 点击后正确跳转
- 不影响 Agent Card 的其他功能

---

- [ ] **Unit 5: 添加 i18n 翻译**

**Goal:** 为新增功能添加中英文翻译

**Requirements:** R6

**Dependencies:** Unit 2, Unit 3, Unit 4

**Files:**
- Modify: `lib/i18n.tsx`

**Approach:**
- 添加翻译 key：
  - `workspace.title`: "Workspace - {agentName}" / "工作区 - {agentName}"
  - `workspace.empty`: "No files in this directory" / "此目录为空"
  - `workspace.back`: "Back" / "返回"
  - `workspace.breadcrumb.root`: "Root" / "根目录"
  - `workspace.file.name`: "Name" / "名称"
  - `workspace.file.size`: "Size" / "大小"
  - `workspace.file.modified`: "Modified" / "修改时间"
  - `workspace.tooltip.browse`: "Browse workspace" / "浏览工作区"

**Patterns to follow:**
- 参考 `lib/i18n.tsx` 中现有的翻译结构
- 保持中英文翻译一致

**Test scenarios:**
- Happy path: 切换语言时，Workspace 页面文字正确切换
- Happy path: Agent Card tooltip 文字正确切换

**Verification:**
- 所有新增文本都有中英文翻译
- 语言切换正常工作

## System-Wide Impact

- **新增路由**: `/workspace/[agentId]` 页面和 `/api/workspace/[agentId]` API
- **Agent Card 修改**: 添加图标按钮，不影响现有功能
- **无数据层变更**: 只读访问文件系统，不修改配置或会话数据

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| 目录遍历攻击 | API 中严格校验路径，确保解析后的绝对路径以 workspace 路径开头 |
| 大目录性能问题 | 暂不处理分页，如目录文件过多可能影响性能（可后续优化） |
| 符号链接循环 | 使用 `fs.stat` 而非 `fs.lstat`，跟随符号链接但不检测循环（依赖系统限制） |

## Documentation / Operational Notes

- 更新 README.md 功能列表，添加 Workspace 文件浏览器
- 截图更新文档中的 Dashboard 预览图

## Sources & References

- Agent Card 组件: `app/components/agent-card.tsx`
- 配置 API: `app/api/config/route.ts`
- Sessions 页面: `app/sessions/page.tsx`
- i18n 库: `lib/i18n.tsx`
