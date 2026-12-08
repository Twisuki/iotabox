import type { ReactNode } from "react"
import { IconButton, List, ListItem, Popover, Text } from "@iotabox/ui"
import { IconLayoutList } from "@tabler/icons-react"
import { useState } from "react"
import { pluginIcon } from "@/components/common/plugin-icon"
import { useWorkbench } from "@/hooks/workbench"
import styles from "./plugin-center.module.css"

export function PluginCenter(): ReactNode {
  const { plugins, open: openPlugin } = useWorkbench()
  const [open, setOpen] = useState(false)

  const groups = new Map<string, typeof plugins>()
  for (const plugin of plugins) {
    const group = plugin.manifest.group ?? "未分组"
    const bucket = groups.get(group)
    if (bucket === undefined)
      groups.set(group, [plugin])
    else
      bucket.push(plugin)
  }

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
      {[
        ...groups.entries(),
      ].map(([group, items]) => (
        <div key={group} className={styles.group}>
          <Text size="sm" tone="muted" className={styles.groupTitle}>{group}</Text>
          <List>
            {items.map(plugin => (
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
        </div>
      ))}
    </Popover>
  )
}
