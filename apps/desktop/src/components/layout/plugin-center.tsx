import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { IconButton, List, ListItem, Popover } from "@iotabox/ui"
import { useState } from "react"
import { useWorkbench } from "@/hooks/workbench"

export function PluginCenter(): ReactNode {
  const { plugins, open: openPlugin } = useWorkbench()
  const [open, setOpen] = useState(false)

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      width={240}
      trigger={(
        <IconButton label="插件">
          <Icon name="shell.plugins" />
        </IconButton>
      )}
    >
      <List>
        {plugins.map(plugin => (
          <ListItem
            key={plugin.id}
            icon={<Icon name={plugin.icon} />}
            title={plugin.name}
            description={plugin.loaded
              ? undefined
              : (plugin.error ?? plugin.sourceError ?? "不可用")}
            onClick={plugin.loaded && plugin.enabled
              ? () => {
                  openPlugin(plugin.id)
                  setOpen(false)
                }
              : undefined}
          />
        ))}
      </List>
    </Popover>
  )
}
