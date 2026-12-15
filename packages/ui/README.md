# @iotabox/ui

iotabox 的组件库: 纯 CSS 变量加 CSS Modules, 不引入原子类框架, 也不依赖 Radix.

## 安装

```bash
pnpm add @iotabox/ui
```

需要 `react >= 19` 与 `react-dom >= 19` 作为 peer 依赖.

## 样式

组件样式随包提供, 需要显式引入一次:

```ts
import "@iotabox/ui/index.css"
```

配色与间距来自 `--iotabox-*` CSS 变量. 中性色有 13 个槽 (`bg` `surface` `text` 等), 普通色有主色加 6 个色相, 每族 7 个槽; 覆盖变量即可换主题.

## 用法

```tsx
import { Button, Flex, Text } from "@iotabox/ui"

export function Panel() {
  return (
    <Flex direction="column" gap={3}>
      <Text strong>标题</Text>
      <Button color="primary">确定</Button>
    </Flex>
  )
}
```

| 分组   | 组件                                                                 |
| ------ | -------------------------------------------------------------------- |
| 布局   | `Box` `Flex` `Grid` `Scroll` `Divider`                               |
| 排版   | `Text` `Heading` `Badge`                                             |
| 表单   | `Button` `IconButton` `Input` `TextArea` `Checkbox` `Select` `Field` |
| 展示   | `Panel` `Empty` `Spinner` `Progress` `List` `ListItem`               |
| 小组件 | `Widget` `WidgetHeader` `WidgetActions` `WidgetContent`              |
| 浮层   | `Dialog` `Popover` `Tooltip`                                         |

## 颜色

颜色拆成两个维度:

| 维度      | 取值                                                             |
| --------- | ---------------------------------------------------------------- |
| `variant` | `solid` `soft` `outline` `ghost`                                 |
| `color`   | `primary` `red` `amber` `green` `teal` `blue` `violet` `neutral` |

`Button` 默认 `solid` 加 `neutral`, 即中性按钮. `Text` 的 `tone` 只表达中性强调 (`default` `muted` `dimmed`), 需要颜色时用 `color`.

主色可在运行时生成七个槽:

```ts
import { createPalette, hueSlots } from "@iotabox/ui"

const palette = createPalette({ mode: "dark", primary: { hue: 255 } })
palette.primary.base // #278bfc
```

## 间距

`--iotabox-space-1` 到 `--iotabox-space-9`, 由 `--iotabox-space-unit` 乘整数得到, 覆盖 unit 即可整体缩放. 布局 props 只在 `Box` `Flex` `Grid` 上, 其他组件默认无外边距.

## 许可

MIT
