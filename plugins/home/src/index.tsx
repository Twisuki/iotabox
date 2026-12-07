import type { PluginComponent } from "@iotabox/ui"
import { Flex, Text } from "@iotabox/ui"

const Home: PluginComponent = () => (
  <Flex direction="column" gap={3}>
    <Text variant="title">主页</Text>
    <Text tone="muted">插件列表尚未接入</Text>
  </Flex>
)

export default Home
