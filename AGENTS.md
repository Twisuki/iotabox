# iotabox

本文件只描述架构层面的约定, 其余规范沿用全局 `AGENTS.md`.

## 架构

### 公共与非公共位置

```text
packages/               可复用包, 宿主与插件都可依赖
  types/ ui/ icons/       对外发布 (npm), 属于公共契约
  bridge/ core/ context/  宿主内部实现, 不发布
  plugin/ plugin-build/   插件开发与构建工具
  pi-extension/           pi 侧扩展, 仅宿主分发
plugins/                内置插件, 独立构建单元, 只能依赖公共契约包
apps/desktop/src/
  components/           应用壳, 全应用共享 (顶栏 / 标签栏 / 通知 / 弹窗 / 错误边界)
  pages/                内置页面及其私有组件
  runtime/              宿主运行时, 插件不得引用
  stores/ hooks/        全局状态与组合逻辑
```

判定: 被两个以上页面使用或属于应用壳才进 `components/`; 只服务单个页面的留在页面目录内;
插件能看到的只有 `@iotabox/types`、`@iotabox/ui`、`@iotabox/icons` 与 `react`.

### 单文件长度

| 项           | 目标   | 硬上限 |
| ------------ | ------ | ------ |
| 单文件       | 120 行 | 300 行 |
| 单函数       | 40 行  | 60 行  |
| 单目录文件数 | 8      | 12     |

超过硬上限时当场处理; 确实无法再分时, 在文件头用一行注释说明原因.

### 组织与命名

1. 页面是目录: `src/pages/<name>/index.tsx` + 同目录组件, 组件名不加页面名前缀
   (`pages/agent/transcript.tsx`). 目录内文件超过 8 个时才建 `components/` 子目录.
2. 包内按域拆文件, `src/index.ts` 只做 re-export; 单域多文件时用 `src/<domain>/index.ts`.
   对外导出路径不变, 拆分对使用方透明.
3. 插件入口固定 `src/index.tsx`, 只做组装; 面板 / 组件 / 纯函数 / hooks 分别放
   `sections/`、`components/`、`lib/`、`hooks/`.
4. 文件名小写连字符; 业务域由目录表达, 不在文件名里重复
   (`store/auth.ts`、`hooks/auth.ts`, 不用 `auth-store.ts`).
5. 样式就近: `<component>.module.css` 与组件同目录, 只有页面级样式放页面根.
