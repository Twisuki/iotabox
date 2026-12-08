import type { ReactNode } from "react"
import { IconButton, List, ListItem, Popover } from "@iotabox/ui"
import { IconLayoutList } from "@tabler/icons-react"
import { useState } from "react"
import { pluginIcon } from "@/components/common/plugin-icon"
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
          <IconLayoutList />
        </IconButton>
      )}
    >
      <List>
        {plugins.map(plugin => (
          <ListItem
            key={plugin.manifest.id}
            icon={pluginIcon(plugin.manifest.icon)}
            title={plugin.manifest.name ?? plugin.manifest.id}
            onClick={() => {
              openPlugin(plugin.manifest.id)
              setOpen(false)
            }}
          />
        ))}
      </List>
    </Popover>
  )
}
