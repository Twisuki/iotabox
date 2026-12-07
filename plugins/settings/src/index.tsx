import type { PluginComponent } from "@iotabox/ui"
import { Flex, Text } from "@iotabox/ui"

const Settings: PluginComponent = () => (
  <Flex direction="column" gap={3}>
    <Text variant="title">设置</Text>
    <Text tone="muted">设置项尚未接入</Text>
  </Flex>
)

export default Settings
