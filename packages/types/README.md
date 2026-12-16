# @iotabox/types

iotabox 插件清单, context 接口与 capability 的类型定义与常量. 只含类型与常量, 无运行时依赖.

## 安装

```bash
pnpm add @iotabox/types
```

## 内容

| 导出                               | 说明                            |
| ---------------------------------- | ------------------------------- |
| `PluginManifest`                   | 插件清单结构                    |
| `PluginDefinition`                 | 插件定义 (hooks / ui / widget)  |
| `WidgetEntry` / `WidgetSpan`       | 主页小组件定义与尺寸跨度        |
| `WidgetPlacement`                  | 主页摆放条目 (含 modes / title) |
| `WidgetModeGroup` / `WidgetAction` | 小组件菜单模式组与动作          |
| `Context`                          | 宿主授予实例的接口聚合          |
| `InstanceHooks`                    | 实例生命周期钩子                |
| `CAPABILITIES`                     | capability 常量表               |
| `BUILTIN_ONLY_CAPABILITIES`        | 仅内置插件可得的 capability     |
| `ContextError`                     | 带 `code` 的统一错误类型        |

## 用法

```ts
import type { Context, InstanceHooks } from "@iotabox/types"

export const hooks: InstanceHooks = {
  onMount: async (ctx: Context) => {
    await ctx.toast({ title: "已启动" })
  },
}
```

## 许可

MIT
