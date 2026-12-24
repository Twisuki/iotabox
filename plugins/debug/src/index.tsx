import type { Context, PluginDefinition } from "@iotabox/types"
import type { ReactNode } from "react"
import type { DebugTab } from "./sections/tabs"
import { cx, Flex, Scroll, Text } from "@iotabox/ui"
import { useState } from "react"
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
import { DEBUG_TABS, tabMeta } from "./sections/tabs"
import { TasksSection } from "./sections/tasks"
import { WsSection } from "./sections/ws"

function Debug({ ctx }: Readonly<{ ctx: Context }>): ReactNode {
  const { count, peers, bump } = useDebugState(ctx)
  const [tab, setTab] = useState<DebugTab>("basic")

  return (
    <div className={styles.page}>
      <nav className={styles.nav} aria-label="调试栏目">
        {DEBUG_TABS.map(id => (
          <button
            key={id}
            type="button"
            className={cx(styles.tab, id === tab && styles.tabActive)}
            aria-current={id === tab
              ? "page"
              : undefined}
            onClick={() => setTab(id)}
          >
            {tabMeta(id).label}
          </button>
        ))}
      </nav>

      <div className={styles.content}>
        <Scroll grow className={styles.contentBody}>
          <Text size="sm" tone="muted" className={styles.contentLead}>{tabMeta(tab).description}</Text>

          <div className={styles.group} hidden={tab !== "basic"}>
            <Flex direction="column" gap={4}>
              <InstancesSection ctx={ctx} peers={peers} />
              <ActionsSection ctx={ctx} count={count} onBump={bump} />
            </Flex>
          </div>

          <div className={styles.group} hidden={tab !== "capability"}>
            <Flex direction="column" gap={4}>
              <TasksSection ctx={ctx} />
              <EndpointsSection ctx={ctx} />
              <AgentSection ctx={ctx} />
            </Flex>
          </div>

          <div className={styles.group} hidden={tab !== "process"}>
            <Flex direction="column" gap={4}>
              <LauncherSection ctx={ctx} />
              <ProcessSection ctx={ctx} />
            </Flex>
          </div>

          <div className={styles.group} hidden={tab !== "net"}>
            <Flex direction="column" gap={4}>
              <HttpSection ctx={ctx} />
              <WsSection ctx={ctx} />
            </Flex>
          </div>
        </Scroll>
      </div>
    </div>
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
