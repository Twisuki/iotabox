import type { Context, PluginDefinition } from "@iotabox/types"
import type { ReactNode } from "react"
import { Flex, Heading, Scroll } from "@iotabox/ui"
import { HelloWidget } from "./components/hello-widget"
import styles from "./debug.module.css"
import { useDebugState } from "./hooks/use-debug-state"
import { ActionsSection } from "./sections/actions"
import { AgentSection } from "./sections/agent"
import { EndpointsSection } from "./sections/endpoints"
import { HttpSection } from "./sections/http"
import { InstancesSection } from "./sections/instances"
import { LauncherSection } from "./sections/launcher"
import { ProcessSection } from "./sections/process"
import { TasksSection } from "./sections/tasks"
import { WsSection } from "./sections/ws"

function Debug({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const { count, peers, bump } = useDebugState(ctx)

  return (
    <Scroll grow className={styles.page}>
      <Flex direction="column" gap={4}>
        <Heading level={1}>调试</Heading>

        <InstancesSection ctx={ctx} peers={peers} />
        <EndpointsSection ctx={ctx} />
        <TasksSection ctx={ctx} />
        <LauncherSection ctx={ctx} />
        <ProcessSection ctx={ctx} />
        <HttpSection ctx={ctx} />
        <WsSection ctx={ctx} />
        <AgentSection ctx={ctx} />
        <ActionsSection ctx={ctx} count={count} onBump={bump} />
      </Flex>
    </Scroll>
  )
}

export default {
  hooks: {
    onInit: (ctx: Context) => {
      ctx.endpoints.expose("echo", (payload, call) => ({
        echo: payload,
        caller: call.caller.instanceId,
      }))
    },
  },
  ui: Debug,
  widget: [
    {
      id: "hello",
      name: "Hello Developer",
      icon: "plugin.bug",
      modes: [
        {
          id: "tone",
          title: "语气",
          options: [
            { id: "friendly", title: "友好" },
            { id: "terse", title: "简短" },
          ],
        },
      ],
      actions: [
        {
          id: "toast",
          title: "发个 toast",
          icon: "content.message",
          run: (ctx) => {
            void ctx.toast({ level: "success", title: "from action" })
          },
        },
      ],
      view: HelloWidget,
    },
  ],
} satisfies PluginDefinition
