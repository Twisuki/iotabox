import type { ReactNode } from "react"
import { Flex, Text } from "@iotabox/ui"

export default function Settings(): ReactNode {
  return (
    <Flex direction="column" gap={3}>
      <Text variant="title">设置</Text>
      <Text tone="muted">设置项尚未接入</Text>
    </Flex>
  )
}
