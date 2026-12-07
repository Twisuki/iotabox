import type { ReactNode } from "react"
import { cx, Popover, Text } from "@iotabox/ui"
import { IconChevronDown, IconStack2, IconX } from "@tabler/icons-react"
import { useState } from "react"
import iconStyles from "@/components/common/icon-button.module.css"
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
          <IconStack2 className={styles.bell} />
          {current === undefined
            ? null
            : <span className={cx(styles.state, stateClass[current.state])} />}
          <Text
            variant="caption"
            tone={current === undefined
              ? "muted"
              : "default"}
            truncate
          >
            {current === undefined
              ? "暂无"
              : nameOf(current.pluginId)}
          </Text>
          <IconChevronDown className={styles.chevron} />
        </div>
      )}
    >
      {instances.length === 0
        ? <Text variant="caption" tone="muted">暂无实例</Text>
        : instances.map(item => (
            <div key={item.instanceId} className={styles.row}>
              <span className={cx(styles.state, stateClass[item.state] ?? styles.starting)} />
              <Text variant="body" truncate className={styles.name}>{nameOf(item.pluginId)}</Text>
              <button
                className={cx(iconStyles.iconButton, styles.close)}
                type="button"
                aria-label="关闭实例"
                onClick={() => close(item.instanceId)}
              >
                <IconX />
              </button>
            </div>
          ))}
    </Popover>
  )
}
