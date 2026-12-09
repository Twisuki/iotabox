# @iotabox/ui

iotabox 的组件库: 纯 CSS 变量加 CSS Modules, 不引入原子类框架, 交互基于 Radix Primitives.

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

配色与间距来自 `--iotabox-*` CSS 变量, 覆盖变量即可换主题.

## 用法

```tsx
import { Button, Flex, Text } from "@iotabox/ui"

export function Panel() {
  return (
    <Flex direction="column" gap={3}>
      <Text strong>标题</Text>
      <Button variant="primary">确定</Button>
    </Flex>
  )
}
```

| 分组 | 组件                                                                 |
| ---- | -------------------------------------------------------------------- |
| 布局 | `Box` `Flex` `Grid`                                                  |
| 排版 | `Text` `Heading`                                                     |
| 表单 | `Button` `IconButton` `Input` `TextArea` `Checkbox` `Select` `Field` |
| 展示 | `Badge` `Divider` `Panel` `Empty` `Spinner` `Scroll`                 |
| 列表 | `List` `ListItem`                                                    |
| 浮层 | `Dialog` `Popover`                                                   |

布局 props 只在 `Box` `Flex` `Grid` 上, 组件默认无外边距.

## 许可

MIT
