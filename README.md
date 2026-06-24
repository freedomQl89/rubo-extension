# Rubo AI — 总加速师的贴身助手 🐻🍞

> 包子帝亲自部署、亲自指挥的 AI 回复助手。哪里有递刀子的机会，哪里就有 Rubo。

Twitter/X 上的 AI 回复助手（Chrome MV3，基于 WXT + React 19 + TypeScript + Tailwind v4）。
在推文上注入「AI 回复」工具条、划词浮动按钮、可拖拽 FAB，并通过侧边栏聊天 UI 流式吐出回复——
锐评、阴阳、加速，一条龙服务；顺手把推广、推荐、Grok 这些维稳广告全部送进收容所。


## 功能（厉害了我的包）

- **AI 回复工具条** — 在每条推文上方注入工具条（Shadow DOM 隔离），一键递刀。
- **划词回复** — 在 Twitter/X 选中文本（≥5 字）即弹出浮动「AI 回复」按钮，看见什么阴阳什么。
- **悬浮按钮 FAB** — 可拖拽的悬浮入口，点开一个干净的侧边栏会话，位置持久化，按头按到哪都行。
- **右键菜单** — 选中文本后右键「用 Rubo AI 回复」，把选区当上下文丢进侧边栏。
- **侧边栏聊天** — SSE 流式吐字，支持 Markdown、多轮会话与历史记录，包子帝本帝在线陪聊。
- **多种回复风格** — `roast`（锐评）/ `yinyang`（阴阳怪气）/ `accelerate`（加速）/ `reply`（包子帝回复）/ `chat`（包子帝陪聊），每个会话各自保持人设，绝不串戏。
- **广告屏蔽** — 推广推文、推荐栏、侧边栏、Grok 等维稳入口一律隐藏，并统计「今日已清理 X 条精神鸦片」。
- **模板与远程内容** — 内置/自定义回复模板，每日金句、模板、梗词库、UI 文案均可远程热更新（24h 缓存），不必重新发版就能与时俱进、保持队形。
- **主题** — `imperial`（龙袍）/ `winnie`（维尼）/ `blacklist`（黑名单）/ `baozi`（包子）/ `safe`（人畜无害·摸鱼用）五套主题，看场合换皮。



## 开发

```bash
npm install
npm run dev          # Chrome 热重载，产物在 .output/chrome-mv3-dev/
npm run dev:firefox  # Firefox 热重载
npm run compile      # 仅类型检查 (tsc --noEmit)
```

加载扩展：打开 `chrome://extensions` → 开启开发者模式 → 「加载已解压的扩展程序」→ 选择 `.output/chrome-mv3-dev/`。

> `wxt.config.ts` 中 `runner.disabled: true`，dev 不会自动拉起浏览器，省得惊动有关部门。
> 开发模式下 `BACKEND_URL` 默认 `http://localhost:8888`，`RUBO_TOKEN` 默认 `CHANGE_ME`。

## 构建与打包

```bash
npm run build        # 生产构建（需注入 VITE_RUBO_TOKEN，见下）
npm run zip          # 打包上传 Chrome Web Store
```

生产构建需提供与后端 `RUBO_TOKEN` 一致的密钥（口令对不上，包子帝不开门），二选一：

```bash
VITE_RUBO_TOKEN=xxxxx npm run build          # 内联注入
# 或：复制 .env.example 为 .env.production 填好后直接 npm run build
```

环境变量（构建时注入 `sidepanel/App.tsx`）：

| 变量 | 说明 | 默认 |
| --- | --- | --- |
| `VITE_RUBO_TOKEN` | 与后端 `RUBO_TOKEN` 一致的共享密钥（生产必填，相当于进宫的腰牌） | — |
| `VITE_BACKEND_URL` | 后端 API 地址（可选，覆盖默认） | 生产 `https://api.airubo.com` / 开发 `http://localhost:8888` |

`.env.production` 已被 gitignore，绝不上交组织。

## 目录结构

```
entrypoints/   扩展入口（WXT 约定目录）
  background.ts          后台 service worker（侧边栏、右键菜单、远程内容拉取）
  twitter.content.tsx    推文工具条注入 + 广告屏蔽
  selection.content.tsx  划词浮动按钮（仅 Twitter/X）
  fab.content.ts         可拖拽悬浮按钮（仅 Twitter/X）
  popup/                 弹窗（每日金句 + 打开侧边栏）
  sidepanel/             侧边栏聊天 UI + 主题样式
components/    React 组件（聊天、模板管理、广告屏蔽面板、历史等）
utils/         storage、远程内容、模板、头像、rubo-bar 等共享逻辑
assets/        构建时打包的图片资源（hat.png，那顶维尼帽）
public/        原样拷贝的静态资源（图标）
```


---

> 本扩展仅供学习交流与言论自由演练。包子帝表示：这盛世，如你所愿。🍞
