import type { ReactNode } from "react"
import { Box, Flex, Text } from "@iotabox/ui"

export function SettingRow({ title, description, children }: Readonly<{
  title: string
  description?: string
  children: ReactNode
}>): ReactNode {
  return (
    <Flex align="center" justify="between" gap={4}>
      <Flex direction="column" gap={1}>
        <Text strong>{title}</Text>
        {description === undefined
          ? null
          : <Text size="sm" tone="muted">{description}</Text>}
      </Flex>
      <Box width={200}>{children}</Box>
    </Flex>
  )
}
