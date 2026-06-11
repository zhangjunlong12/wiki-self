# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目信息

**应用名称：** 灵感速记
**框架：** React Native with Expo SDK 54

## 常用命令

```bash
cd InspirationPad

npm start              # 启动 Expo 开发服务器
npx expo run:android   # 构建并运行在 Android
npx expo run:android --variant release  # 构建 Release APK
npx expo run:ios        # 构建并运行在 iOS
npx tsc --noEmit        # TypeScript 类型检查
```

## 架构

### 数据流
UI → Zustand Store (`store/useStore.ts`) → Services (`services/`) → SQLite / FileSystem

### 状态管理
Zustand store 统一管理所有状态：folders, notes, currentFolderId, currentNote 等。操作方法为 async，协调 UI、store、services 三层。

### Services 层
- `services/database.ts` — SQLite 操作（expo-sqlite），处理 folders 和 notes 的 CRUD。布尔值 isStarred 存储为 INTEGER (0/1)。
- `services/storage.ts` — 文件系统操作（expo-file-system），处理附件存储和导入导出。
- `services/speech.ts` — 语音识别预留接口。

### 导航
expo-router 文件路由：
- `app/index.tsx` — `/` 首页（空间选择 + 笔记网格 + Tab切换）
- `app/note/[id].tsx` — `/note/:id` 笔记编辑页（modal）
- `app/search.tsx` — `/search` 搜索页（modal）
- `app/settings.tsx` — `/settings` 设置页（modal）

### 主题
`constants/theme.ts` 包含 colors, spacing, typography。使用珊瑚红强调色 (#E85A4F)。

## 关键模式

### 数据库初始化
`initDatabase()` 在 `app/_layout.tsx` 挂载时调用一次。各查询方法内部会延迟初始化。

### 创建笔记
`createNote(folderId)` 如果目标空间不存在会创建默认空间。

### 附件存储
图片命名格式 `{noteId}_{timestamp}.jpg`，存储在 DocumentDirectory/attachments/。删除笔记时调用 `deleteAttachmentsForNote()` 清理附件。

### 自动保存
笔记编辑使用 1 秒 debounce 防抖自动保存。

### 记忆曲线模式
`utils/spacedRepetition.ts` 定义艾宾浩斯遗忘曲线间隔。`displayMode` 状态切换「记忆模式」和「全部笔记」。`loadNotesForMemoryReview()` 只加载到时间的笔记。点击记忆模式笔记会自动标记复习。

## 添加新功能

在 Note 或 Folder 类型添加新字段时：
1. 添加到 `types/index.ts`
2. 更新 `services/database.ts` 的 schema 和 CRUD
3. 更新 `services/storage.ts`（如涉及文件操作）
4. 更新 Zustand store（如需要）
5. 更新 UI 组件

## 注意事项

- 使用 `utils/uuid.ts` 生成 UUID，不要用 `uuid` 包（依赖 Node.js crypto，React Native 不可用）
- 空间现在叫"空间"不是"文件夹"，相关 UI 文本需保持一致
