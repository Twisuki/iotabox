import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Flex, Text } from "@iotabox/ui"

export default function Launcher({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  return (
    <Flex direction="column" gap={3}>
      <Text variant="title">启动</Text>
      <Text tone="muted">条目管理尚未实现</Text>
      <Flex gap={2}>
        <Button
          variant="primary"
          onClick={() => {
            void ctx.toast({ title: "启动插件占位" })
          }}
        >
          试一下
        </Button>
      </Flex>
    </Flex>
  )
}
