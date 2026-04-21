---
title: 文件预览与编辑功能
type: feat
status: active
date: 2026-04-21
---

# 文件预览与编辑功能

## Overview

为 Workspace 文件浏览器添加文件预览和编辑功能。点击文件后弹出 Modal，支持文本/图片/视频预览，以及文本文件的编辑保存。

## Problem Frame

当前文件浏览器只能查看目录结构，无法查看文件内容。用户需要预览和编辑 workspace 中的文件。

## Requirements Trace

- R1. 点击文件弹出 Modal 预览
- R2. 支持文本文件预览（带语法高亮）
- R3. 支持图片文件预览（png, jpg, gif, svg, webp）
- R4. 支持视频文件预览（mp4, webm, ogg）
- R5. 二进制文件显示"无法预览"提示
- R6. 文本文件支持编辑和保存
- R7. 不限制预览文件大小
- R8. Modal 支持关闭和 ESC 快捷键

## Scope Boundaries

- 仅支持 workspace 目录内的文件
- 不限制文件大小，但大文件可能影响性能
- 视频预览使用浏览器原生支持
- 编辑功能仅支持文本文件

## Context & Research

### Relevant Code

- **文件列表组件**: `app/components/workspace-file-list.tsx` - 需要添加 onFileClick 回调
- **Workspace 页面**: `app/workspace/[agentId]/page.tsx` - 需要集成 Modal
- **现有 API**: `app/api/workspace/[agentId]/route.ts` - 参考安全路径校验

### 技术方案

- **Modal**: 使用 React Portal + CSS 实现，支持 ESC 关闭
- **语法高亮**: 使用 prismjs 或 highlight.js
- **图片预览**: 使用 `<img>` 标签，支持缩放
- **视频预览**: 使用 `<video>` 标签
- **编辑**: textarea 编辑，API 保存

## Key Technical Decisions

1. **API 设计**: 
   - `GET /api/workspace/[agentId]/file?path=` - 读取文件内容
   - `POST /api/workspace/[agentId]/file?path=` - 保存文件内容
2. **安全**: 复用现有路径校验逻辑
3. **Modal 状态**: 使用 React state 管理，不污染 URL
4. **文件类型检测**: 基于扩展名 + MIME 类型

## Implementation Units

- [ ] **Unit 1: 创建文件内容 API 路由**

**Goal:** 提供读取和保存文件内容的 API

**Requirements:** R1, R6

**Dependencies:** None

**Files:**
- Create: `app/api/workspace/[agentId]/file/route.ts`

**Approach:**
- GET: 读取文件内容，返回 `{ content: string, mimeType: string }`
- POST: 保存文件内容，接收 `{ content: string }`
- 复用现有路径安全校验逻辑
- 支持二进制文件读取（图片/视频返回 base64 或重定向）
- 错误处理：文件不存在、路径越界、权限不足

**Patterns to follow:**
- 参考 `app/api/workspace/[agentId]/route.ts` 的路径校验

**Test scenarios:**
- Happy path: 读取文本文件返回内容
- Happy path: 读取图片返回 base64
- Happy path: 保存文本文件成功
- Error path: 读取不存在的文件返回 404
- Error path: 路径越界返回 403
- Error path: 保存二进制文件返回 400

**Verification:**
- API 能正确读写文件
- 安全校验正常工作

---

- [ ] **Unit 2: 创建文件预览 Modal 组件**

**Goal:** 实现支持多种文件类型的预览 Modal

**Requirements:** R1, R2, R3, R4, R5, R8

**Dependencies:** Unit 1

**Files:**
- Create: `app/components/file-preview-modal.tsx`

**Approach:**
- Props: `{ file: FileItem, agentId: string, currentPath: string, onClose: () => void, onSave?: (content: string) => void }`
- 使用 React Portal 渲染到 body
- ESC 键监听关闭
- 点击背景关闭
- 文件类型判断：
  - 图片: png, jpg, jpeg, gif, svg, webp
  - 视频: mp4, webm, ogg
  - 文本: txt, md, json, jsonl, ts, tsx, js, jsx, css, scss, less, html, yaml, yml, sh, bash, zsh, py, rb, go, rs, java, cpp, c, h, swift, kt
  - 其他: 显示"无法预览"
- 文本预览: 使用 `<pre>` + 语法高亮
- 图片预览: `<img>` 自适应容器，支持点击放大
- 视频预览: `<video controls>`
- 加载状态: 显示 spinner
- 错误状态: 显示错误信息

**Patterns to follow:**
- 参考现有 UI 样式（Tailwind CSS）
- 使用 CSS 变量适配主题

**Test scenarios:**
- Happy path: 打开文本文件显示内容
- Happy path: 打开图片文件显示预览
- Happy path: 打开视频文件显示播放器
- Happy path: 按 ESC 关闭 Modal
- Happy path: 点击背景关闭 Modal
- Edge case: 大文本文件正常显示
- Error case: 文件读取失败显示错误

**Verification:**
- Modal 正确显示各种文件类型
- 关闭功能正常工作

---

- [ ] **Unit 3: 添加文本编辑功能**

**Goal:** 文本文件支持编辑和保存

**Requirements:** R6

**Dependencies:** Unit 1, Unit 2

**Files:**
- Modify: `app/components/file-preview-modal.tsx`

**Approach:**
- 文本预览模式下显示"编辑"按钮
- 点击编辑切换到编辑模式（textarea）
- 显示"保存"和"取消"按钮
- 保存时调用 POST API
- 保存成功提示，失败显示错误
- 编辑前确认（可选）：如果文件较大提示

**Patterns to follow:**
- 参考现有按钮样式
- 使用现有 toast/notification 模式（如果有）

**Test scenarios:**
- Happy path: 编辑文本文件并保存成功
- Happy path: 取消编辑返回预览模式
- Error path: 保存失败显示错误
- Edge case: 编辑大文件不卡顿

**Verification:**
- 编辑功能正常工作
- 保存后内容正确更新

---

- [ ] **Unit 4: 集成到 Workspace 页面**

**Goal:** 在 Workspace 页面集成文件预览功能

**Requirements:** R1

**Dependencies:** Unit 2, Unit 3

**Files:**
- Modify: `app/workspace/[agentId]/page.tsx`

**Approach:**
- 添加 state 管理当前预览文件
- 传递 onFileClick 回调给 WorkspaceFileList
- 条件渲染 FilePreviewModal
- 关闭时清空 state

**Patterns to follow:**
- 参考现有 state 管理模式

**Test scenarios:**
- Happy path: 点击文件打开预览 Modal
- Happy path: 关闭 Modal 返回文件列表
- Happy path: 不同文件类型正确打开

**Verification:**
- 点击文件正确打开预览
- 页面状态管理正常

---

- [ ] **Unit 5: 添加 i18n 翻译**

**Goal:** 为新增功能添加中英文翻译

**Requirements:** 所有 UI 文本

**Dependencies:** Unit 2, Unit 3

**Files:**
- Modify: `lib/i18n.tsx`

**Approach:**
- 添加翻译 key：
  - `preview.title`: "File Preview" / "文件预览"
  - `preview.edit`: "Edit" / "编辑"
  - `preview.save`: "Save" / "保存"
  - `preview.cancel`: "Cancel" / "取消"
  - `preview.close`: "Close" / "关闭"
  - `preview.unsupported`: "Cannot preview this file type" / "无法预览此文件类型"
  - `preview.loading`: "Loading..." / "加载中..."
  - `preview.error`: "Failed to load file" / "加载文件失败"
  - `preview.saveSuccess`: "Saved successfully" / "保存成功"
  - `preview.saveError`: "Failed to save" / "保存失败"

**Verification:**
- 所有新文本都有翻译
- 语言切换正常工作

## System-Wide Impact

- **新增 API**: `/api/workspace/[agentId]/file` GET/POST
- **新增组件**: `FilePreviewModal`
- **修改页面**: Workspace 页面集成 Modal

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| 大文件性能问题 | 不限制大小，但使用虚拟滚动或分页（后续优化） |
| 二进制文件误编辑 | 编辑功能仅对文本文件启用 |
| 并发编辑冲突 | 简单实现，不处理并发（后续优化） |

## Sources & References

- Workspace API: `app/api/workspace/[agentId]/route.ts`
- File List: `app/components/workspace-file-list.tsx`
- i18n: `lib/i18n.tsx`
