<div align="center">

# iotabox

可拓展, 热更新, 自进化的全能 AI 工具箱

[![CI](https://img.shields.io/github/actions/workflow/status/Twisuki/iotabox/ci.yml?branch=main)](https://github.com/Twisuki/iotabox/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Twisuki/iotabox)](https://github.com/Twisuki/iotabox/releases)
[![License](https://img.shields.io/github/license/Twisuki/iotabox)](./LICENSE)

</div>

基于 Tauri 2 与 React 19 的桌面宿主. 窗口、标签栏、通知、任务与插件管理由宿主提供, 具体功能以插件接入; 同时可以直接对话系统里已安装的 `pi`, 让 agent 操作宿主本身.

| 特性     | 说明                                                                                                                                 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 插件化   | 插件是一个独立打包的前端包加 `manifest.json`, 按 capability 申请权限; 内置插件库、调试、启动、待办, 外部插件从本地目录导入并支持更新 |
| 多标签页 | 每个 `ui: true` 的插件占一个标签页, 插件可自行设置标题与角标, 标签栏可收起                                                           |
| 宿主能力 | 通知与任务列表、实例管理、键值存储、插件间端点调用、托盘、全局热键、无边框窗口                                                       |
| Agent    | 探测系统已安装的 `pi`, 一个会话一个子进程, 会话页支持模型与思考强度、克隆、分叉、导出, 插件也可以用 `ctx.agent` 唤起会话             |
| pi 工具  | 把插件管理、实例、标签页、通知、任务、存储与插件构建注册成 pi 工具, 带审批与审计                                                     |
| 组件库   | `@iotabox/ui` 只用 CSS 变量与 CSS Modules, 不引入原子类框架, 也不依赖 Radix                                                          |
| 主页     | 主页是宿主内置页面, 可编排小组件; 插件通过定义对象的 `widget` 提供, 宿主也有内置小组件 (Hello / 时钟 / 启动器 / 最近标签 / 会话状态) |

## 快速开始

### 1. 环境

| 项       | 版本                                     |
| -------- | ---------------------------------------- |
| Node     | 24 以上                                  |
| pnpm     | 11 以上                                  |
| Rust     | 1.92, 已由 `rust-toolchain.toml` 固定    |
| WebView2 | Windows 11 自带, Windows 10 需安装运行时 |

### 2. 安装依赖

```bash
pnpm install
```

### 3. 开发

```bash
pnpm dev
```

`tauri dev` 通过 `apps/desktop/src-tauri/tauri.dev.conf.json` 使用独立的 identifier, 数据目录与已安装的正式版分开, 两者可以同时运行.

只调前端时用 `pnpm dev:web`, 浏览器打开 `http://localhost:1420`, 但涉及 Rust 命令的部分不可用.

### 4. 构建

```bash
pnpm build:app
```

产物是 Windows 的 NSIS 安装包; 只要可执行文件用 `pnpm build:app:no-bundle`.

## 架构

### 目录

```text
apps/desktop    宿主: Tauri 后端与前端 shell
  src-tauri     Rust 命令、状态与系统集成
  src/runtime   宿主组装, 插件加载, agent 会话
packages        公共包与宿主内部模块
  types         插件清单, Context 与 capability 类型
  ui            组件库
  icons         图标子集
  bridge        前端到 Rust 的调用封装
  core          实例注册与生命周期
  context       实例上下文的构造与权限守卫
  plugin        清单校验与权限审计
  plugin-build  插件构建预设与共享模块表
  pi-extension  pi 扩展, 宿主能力的工具通道
plugins/*       内置插件
```

### 脚本

| 脚本                     | 内容                |
| ------------------------ | ------------------- |
| `pnpm dev`               | 起 Tauri 开发宿主   |
| `pnpm dev:web`           | 只起前端            |
| `pnpm dev:plugins`       | 内置插件构建监听    |
| `pnpm build`             | 全部 JS 产物        |
| `pnpm build:packages`    | 库包 `dist`         |
| `pnpm build:plugins`     | 内置插件 `dist`     |
| `pnpm build:web`         | 宿主前端            |
| `pnpm build:app`         | Windows 安装包      |
| `pnpm check`             | 每包 `tsc --noEmit` |
| `pnpm lint` / `pnpm fix` | eslint 检查与修复   |
| `pnpm changeset`         | 记录待发布变更      |

### 仓库结构

pnpm workspace 加 Turbo, 分三层:

| 层       | 内容                                                                                                          |
| -------- | ------------------------------------------------------------------------------------------------------------- |
| 公共契约 | `packages/{types,ui,icons}` 对外发布, 插件只依赖它们与 `react`                                                |
| 宿主内部 | `packages/{bridge,core,context,plugin,plugin-build,pi-extension}` 与 `apps/desktop/src/runtime`, 插件不得引用 |
| 内置插件 | `plugins/*`, 与外部插件遵守同一套契约                                                                         |

## 插件

一个插件由 `manifest.json` 与 `src/index.tsx` 组成, 构建产物在 `dist/`, 内含清单、`index.js` 与可选的 `index.css`.

```json
{
  "id": "hello",
  "name": "问候",
  "version": "0.1.0",
  "hostApi": "^0.6.0",
  "entry": "index.js",
  "ui": true,
  "capabilities": ["toast"],
  "icon": "plugin.puzzle"
}
```

按定义对象里的字段分三种表现面, 可以同时存在:

- `ui`: 标签页视图, 清单 `ui: true`.
- `widget`: 主页小组件数组, 清单 `ui` 可为 `false`.
- `hooks`: 生命周期钩子; 纯后台插件只写 `onInit`, 干完调用 `ctx.self.stop()` 退出.

```tsx
import type { Context, PluginDefinition } from "@iotabox/types"

function Hello({ ctx }: Readonly<{ ctx: Context }>) {
  return (
    <button onClick={() => ctx.toast({ title: "你好" })}>
      问候
    </button>
  )
}

export default {
  ui: Hello,
  widget: [],
} satisfies PluginDefinition
```

构建配置直接用宿主提供的预设:

```ts
import { pluginConfig } from "@iotabox/plugin-build"

export default pluginConfig()
```

`react` 与 `@iotabox/{types,ui,icons}` 不再打包进插件: 插件构建时把宿主模块映射到 `globalThis.__iotabox`, 产物为不含 `import` 的 IIFE; 宿主在沙箱 iframe 加载时注入单实例运行时 (React / ReactDOM / types / ui / icons), 插件不需要写 `dependencies` 与 `peerDependencies`.

**沙箱**: 每个插件实例运行在 `sandbox="allow-scripts"` 的 iframe 中, `window` / `document` / `localStorage` 属于 iframe 自己, 无法触碰宿主 DOM; 宿主能力只能经 `ctx`。`ctx` 参数与返回值需可结构化克隆; iframe 内 `Dialog` / `Popover` 等浮层会被 iframe 视口裁剪, 宿主级弹窗/通知请用 `ctx.alert` / `ctx.notify`; 宿主全局快捷键在 iframe 聚焦时不生效.

**图标**: 宿主界面 (插件列表 / 标签栏 / 启动器) 只读清单 `icon`, 填 `@iotabox/icons` 里的图标名; 定义对象的 `icon` 组件不再由宿主渲染, 仅在插件自有 UI 中使用 (可自行引入 `@tabler/icons-react`, 写进 `dependencies` 随插件构建打包).

**权限**: 调用 `ctx` 上任何接口都要在清单的 `capabilities` 里声明, 未声明会 reject `EPERM`. 完整清单见 `@iotabox/types`; `fs:abs` `process:exec` 等高风险能力会在安装对话框里单独标注, `registry:all` `host:manage` 只有内置插件能拿到.

### 小组件

插件在定义对象里提供 `widget` 数组, 每个条目声明一个主页小组件:

| 字段          | 说明                                                                                                                 |
| ------------- | -------------------------------------------------------------------------------------------------------------------- |
| `id` / `name` | 小组件 id (小写字母 / 数字 / 连字符) 与标题                                                                          |
| `icon`        | 图标名, 缺省回落插件图标                                                                                             |
| `chrome`      | `card` (默认, header + content 两段底色) 或 `immersive` (透明 header, 内容无内边距)                                  |
| `min` / `max` | 12 栅格下的 `WidgetSpan { w, h }`, 默认 `2x2` / `12x12`, 新摆放默认 `6x2` 并夹取                                     |
| `interval`    | 定时重挂载间隔, 下界 30s (`ui:fast-refresh` 放宽到 1s)                                                               |
| `modes`       | 菜单顶部单选项组 `[{ id, title, options: [{ id, title }] }]`, 选中值在 `ctx.self.args.modes`                         |
| `actions`     | `[{ id, title, icon?, enabled?, run(ctx) }]`: 带 `icon` 的常驻 header 按钮, 不带 `icon` 的进三点菜单; 执行后不重挂载 |
| `view`        | `({ ctx, size }) => ReactNode`, `size` 随拉伸重渲染 (不重启实例), 也可用 CSS 容器查询                                |

- 宿主卡片已绘好 header 与内容区, 视图填满内容区 (`width/height: 100%`, `min-height: 0`)
- `ctx.store.instance` (能力 `store:instance`) 存摆放级持久状态, `ctx.store.plugin` 存插件共享数据
- 需要滚动时用 `@iotabox/ui` 的 `Scroll` 组件 (`direction` / `scrollbar`), 不要自己写 `overflow: auto`
- 插件标签页获得整块内容区 (无外边距), 边距由插件自己在根节点加 (如 `space-5`)

## Agent

宿主本身可以当作 pi 的图形客户端: 会话跑在真实的 `pi` 进程里, 宿主负责界面、会话管理与工具通道.

### 前置条件

| 项   | 要求                                        |
| ---- | ------------------------------------------- |
| `pi` | 已安装且能在 `PATH` 里找到, 版本 `>=1.5 <2` |
| 凭据 | 已在 pi 侧配置, 否则会话能开但请求会失败    |

宿主不复制也不清理 pi 的配置, 用户已有的扩展、skills、提示模板、模型与凭据直接生效. 找不到 pi 或版本不符时, 会话页给出安装或升级提示, 插件侧调用 `ctx.agent` 一律 reject `EUNAVAILABLE`.

### 会话

一个会话对应一个 `pi --mode rpc` 子进程, 协议沿用 pi 的 RPC, 会话文件落在数据目录的 `agent/sessions`, 会话索引是 `agent/index.json`. 关闭会话即关 stdin 并回收进程; webview 重载后会接管仍在运行的进程, 不重建.

会话页支持模型与思考强度、斜杠命令、自动压缩上下文、自动重试、克隆、分叉、导出, 以及把插件会话接管为宿主会话, 使其不再随插件实例终止.

### 插件侧

`ctx.agent` 提供 `start` `run` `list`. 会话的工作目录只能取宿主给定的 `workspace` `data` `cwd`, 用任意路径需要 `agent:abs`.

| capability    | 效果                 |
| ------------- | -------------------- |
| `agent:run`   | 起会话, 读会话列表   |
| `agent:write` | 会话可写文件         |
| `agent:exec`  | 会话可执行命令       |
| `agent:abs`   | 会话可用任意工作目录 |

`agent:write` 与 `agent:exec` 决定会话的 access 档位, 档位越高, 插件会话在 pi 侧被放开的内置工具越多.

### pi 工具

反方向由 `@iotabox/pi-extension` 完成: 把宿主能力注册成 `iotabox_*` 工具, 覆盖插件与实例管理、标签页、通知、任务、存储、插件构建与安装, 共 22 个. 会改动宿主的工具先弹确认, 每次调用写进日志. 扩展产物随安装包分发, 不需要单独安装.

## 许可证

[MIT](./LICENSE)
