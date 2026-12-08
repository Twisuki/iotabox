import type { ReactNode } from "react"
import { Empty, Flex, Heading, Panel } from "@iotabox/ui"

export default function Settings(): ReactNode {
  return (
    <Flex direction="column" gap={4}>
      <Heading level={1}>设置</Heading>
      <Panel title="常规">
        <Empty
          title="设置项尚未接入"
          description="后续在这里配置主题, 布局与插件"
        />
      </Panel>
    </Flex>
  )
}
