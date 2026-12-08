import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { Button, Empty, Flex, Heading, Panel } from "@iotabox/ui"

export default function Launcher({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  return (
    <Flex direction="column" gap={4}>
      <Heading level={1}>启动</Heading>
      <Panel
        title="条目"
        actions={(
          <Button
            size="sm"
            onClick={() => {
              void ctx.toast({ title: "启动插件占位" })
            }}
          >
            试一下
          </Button>
        )}
      >
        <Empty
          title="条目管理尚未实现"
          description="后续在这里维护 cwd 与启动命令"
        />
      </Panel>
    </Flex>
  )
}
