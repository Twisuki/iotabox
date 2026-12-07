import type { ReactNode } from "react"
import { Flex, Text } from "@iotabox/ui"

export default function Home(): ReactNode {
  return (
    <Flex direction="column" gap={3}>
      <Text variant="title">主页</Text>
      <Text tone="muted">插件列表尚未接入</Text>
    </Flex>
  )
}
