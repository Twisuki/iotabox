import type { PluginComponent } from "@iotabox/ui"
import { Button, Flex, Text } from "@iotabox/ui"

const Launcher: PluginComponent = ({ ctx }) => (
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

export default Launcher
