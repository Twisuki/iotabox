import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, Empty, IconButton, List, ListItem, Popover, Text } from "@iotabox/ui"
import { useState } from "react"
import { useWorkbench } from "@/hooks/workbench"
import styles from "./instance-center.module.css"

const stateClass: Record<string, string | undefined> = {
  running: styles.running,
  starting: styles.starting,
  stopping: styles.stopping,
  failed: styles.failed,
}

export function InstanceCenter(): ReactNode {
  const { instances, activeTabId, plugins, close } = useWorkbench()
  const [open, setOpen] = useState(false)
  const current = instances.find(item => item.instanceId === activeTabId)

  const nameOf = (pluginId: string): string => {
    const entry = plugins.find(plugin => plugin.manifest.id === pluginId)
    return entry?.manifest.name ?? pluginId
  }

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="end"
      width={240}
      trigger={(
        <div className={styles.summary}>
          <Icon name="shell.instances" className={styles.bell} />
          {current === undefined
            ? null
            : <span className={cx(styles.state, stateClass[current.state])} />}
          <Text
            size="sm"
            tone={current === undefined
              ? "muted"
              : "default"}
            truncate
          >
            {current === undefined
              ? "暂无"
              : nameOf(current.pluginId)}
          </Text>
          <Icon name="nav.chevron-down" className={styles.chevron} />
        </div>
      )}
    >
      {instances.length === 0
        ? <Empty title="暂无实例" />
        : (
            <List>
              {instances.map(item => (
                <ListItem
                  key={item.instanceId}
                  icon={<span className={cx(styles.state, stateClass[item.state] ?? styles.starting)} />}
                  title={nameOf(item.pluginId)}
                  actions={(
                    <IconButton label="关闭实例" size="sm" onClick={() => close(item.instanceId)}>
                      <Icon name="action.close" />
                    </IconButton>
                  )}
                />
              ))}
            </List>
          )}
    </Popover>
  )
}
