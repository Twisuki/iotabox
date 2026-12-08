import type { ReactNode } from "react"
import { Empty, Flex, Heading, Panel } from "@iotabox/ui"

export default function Home(): ReactNode {
  return (
    <Flex direction="column" gap={4}>
      <Heading level={1}>主页</Heading>
      <Panel>
        <Empty
          title="插件列表尚未接入"
          description="后续按分组展示全部可用插件"
        />
      </Panel>
    </Flex>
  )
}
