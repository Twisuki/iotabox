import type { Context, WidgetArgs, WidgetSpan } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Text } from "@iotabox/ui"
import styles from "./hello-widget.module.css"

/** 调试用小组件: 验证插件自带 widget 的实例, 上下文与能力链路 */
export function HelloWidget({ ctx, size }: Readonly<{ ctx: Context, size: WidgetSpan }>): ReactNode {
  const args = ctx.self.args as Partial<WidgetArgs> | null
  const terse = args?.modes?.tone === "terse"

  return (
    <Flex direction="column" align="center" justify="center" gap={3} className={styles.widget}>
      <Text strong>
        {terse
          ? "hi dev"
          : "hello developer"}
      </Text>
      <Text size="sm" tone="muted" mono>
        {size.w}
        x
        {size.h}
      </Text>
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          void ctx.toast({ level: "success", title: "hello developer" })
        }}
      >
        发个 toast
      </Button>
    </Flex>
  )
}
