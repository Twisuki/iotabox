import type { ReactNode } from "react"
import { cx, Text } from "@iotabox/ui"
import { useWorkbench } from "@/hooks/workbench"
import styles from "./toast-host.module.css"

const levelClass: Record<string, string | undefined> = {
  info: styles.info,
  success: styles.success,
  warn: styles.warn,
  error: styles.error,
}

export function ToastHost(): ReactNode {
  const { toasts } = useWorkbench()

  return (
    <div className={styles.host}>
      {toasts.map(item => (
        <div key={item.id} className={styles.toast}>
          <span className={cx(styles.dot, levelClass[item.level])} />
          <span className={styles.body}>
            <Text variant="body">{item.title}</Text>
            {item.body === undefined
              ? null
              : <Text variant="caption" tone="muted">{item.body}</Text>}
          </span>
        </div>
      ))}
    </div>
  )
}
