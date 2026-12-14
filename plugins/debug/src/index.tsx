import type { Context, PluginDefinition } from "@iotabox/types"
import type { ReactNode } from "react"
import { Flex, Heading } from "@iotabox/ui"
import { HelloWidget } from "./components/hello-widget"
import { useDebugState } from "./hooks/use-debug-state"
import { ActionsSection } from "./sections/actions"
import { AgentSection } from "./sections/agent"
import { InstancesSection } from "./sections/instances"
import { LauncherSection } from "./sections/launcher"
import { TasksSection } from "./sections/tasks"

function Debug({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const { count, peers, bump } = useDebugState(ctx)

  return (
    <Flex direction="column" gap={4}>
      <Heading level={1}>调试</Heading>

      <InstancesSection ctx={ctx} peers={peers} />
      <TasksSection ctx={ctx} />
      <LauncherSection ctx={ctx} />
      <AgentSection ctx={ctx} />
      <ActionsSection ctx={ctx} count={count} onBump={bump} />
    </Flex>
  )
}

export default {
  ui: Debug,
  widget: [
    {
      id: "hello",
      name: "Hello Developer",
      icon: "plugin.bug",
      sizes: ["2x2", "4x2"],
      view: HelloWidget,
    },
  ],
} satisfies PluginDefinition
