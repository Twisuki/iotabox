<div align="center">

# iotabox

插件化的个人工具箱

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
  "hostApi": "^0.4.0",
  "entry": "index.js",
  "ui": true,
  "capabilities": ["toast"],
  "icon": "plugin.puzzle"
}
```

按 `ui` 分两种形态:

- `ui: true`: 默认导出 React 组件, 渲染在一个标签页里.
- `ui: false`: 不导出视图, 只写 `hooks.onInit`, 干完调用 `ctx.self.stop()` 退出.

```tsx
import type { Context } from "@iotabox/types"

export default function Hello({ ctx }: Readonly<{ ctx: Context }>) {
  return (
    <button onClick={() => ctx.toast({ title: "你好" })}>
      问候
    </button>
  )
}
```

构建配置直接用宿主提供的预设:

```ts
import { pluginConfig } from "@iotabox/plugin-build"

export default pluginConfig()
```

`react` 与 `@iotabox/{types,ui,icons}` 由 import map 复用宿主的实例, 必须写在 `peerDependencies`, 写进 `dependencies` 会被构建进产物, 构建期直接报错.

**权限**: 调用 `ctx` 上任何接口都要在清单的 `capabilities` 里声明, 未声明会 reject `EPERM`. 完整清单见 `@iotabox/types`; `fs:abs` `process:exec` 等高风险能力会在安装对话框里单独标注, `registry:all` `host:manage` 只有内置插件能拿到.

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
