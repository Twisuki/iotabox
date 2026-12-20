import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { colorClass, cx, IconButton, Text } from "@iotabox/ui"
import { useWorkbench } from "@/hooks/workbench"
import { levelColor } from "@/runtime/status"
import styles from "./peek-host.module.css"

export function PeekHost(): ReactNode {
  const { peeks, removePeek, setNotificationsOpen } = useWorkbench()

  return (
    <div className={styles.host} role="status" aria-live="polite">
      {peeks.map(item => (
        <div key={item.id} className={styles.peek}>
          <span className={cx(styles.dot, colorClass[levelColor[item.level]])} />
          <button
            className={styles.body}
            type="button"
            onClick={() => setNotificationsOpen(true)}
          >
            <Text strong truncate selectable>{item.title}</Text>
            {item.body === undefined
              ? null
              : <Text size="sm" tone="muted" truncate selectable>{item.body}</Text>}
          </button>
          <IconButton label="关闭通知" size="sm" onClick={() => removePeek(item.id)}>
            <Icon name="action.close" />
          </IconButton>
        </div>
      ))}
    </div>
  )
}
