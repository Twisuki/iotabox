# @iotabox/icons

iotabox 的图标子集: 把 tabler 图标按 `plugin.*` `shell.*` `nav.*` `window.*` `action.*` `state.*` `content.*` 分组, 并提供字符串名到组件的映射.

## 安装

```bash
pnpm add @iotabox/icons
```

需要 `react >= 19` 作为 peer 依赖.

## 用法

```tsx
import { Icon, resolveIcon } from "@iotabox/icons"

export function Toolbar() {
  return <Icon name="action.plus" />
}
```

| 导出          | 说明                                           |
| ------------- | ---------------------------------------------- |
| `Icon`        | 按字符串名渲染图标, 未知名回落 `plugin.puzzle` |
| `resolveIcon` | 返回图标组件, 供需要自定义 props 的场景        |
| `ICON_NAMES`  | 全部可用图标名                                 |
| `isIconName`  | 图标名类型守卫                                 |

清单里的 `icon` 字段就是这套字符串名.

## 许可

MIT
