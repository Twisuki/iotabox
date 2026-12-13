import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import { List, ListItem, Panel, Text } from "@iotabox/ui"

export function InstancesSection({ ctx, peers }: Readonly<{
  ctx: Context
  peers: number
}>): ReactNode {
  return (
    <Panel title="实例">
      <List dividers>
        <ListItem
          title="实例 id"
          description={<Text size="sm" tone="muted" mono>{ctx.self.id}</Text>}
        />
        <ListItem
          title="插件 id"
          description={<Text size="sm" tone="muted" mono>{ctx.self.pluginId}</Text>}
        />
        <ListItem
          title="同族实例"
          description={<Text size="sm" tone="muted" mono>{peers}</Text>}
        />
      </List>
    </Panel>
  )
}
