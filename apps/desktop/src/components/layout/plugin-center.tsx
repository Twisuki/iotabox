import type { ReactNode } from "react"
import { Popover, Text } from "@iotabox/ui"
import { IconLayoutList } from "@tabler/icons-react"
import { useState } from "react"
import iconStyles from "@/components/common/icon-button.module.css"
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
        <button className={iconStyles.iconButton} type="button" aria-label="插件">
          <IconLayoutList />
        </button>
      )}
    >
      {[
        ...groups.entries(),
      ].map(([group, items]) => (
        <div key={group} className={styles.group}>
          <Text variant="caption" tone="muted">{group}</Text>
          {items.map(plugin => (
            <button
              key={plugin.manifest.id}
              className={styles.item}
              type="button"
              onClick={() => {
                openPlugin(plugin.manifest.id)
                setOpen(false)
              }}
            >
              {pluginIcon(plugin.manifest.icon, {
                className: styles.icon,
              })}
              <Text variant="body" truncate>{plugin.manifest.name ?? plugin.manifest.id}</Text>
            </button>
          ))}
        </div>
      ))}
    </Popover>
  )
}
