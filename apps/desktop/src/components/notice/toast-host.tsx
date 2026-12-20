import type { ReactNode } from "react"
import { colorClass, cx, Text } from "@iotabox/ui"
import { useWorkbench } from "@/hooks/workbench"
import { levelColor } from "@/runtime/status"
import styles from "./toast-host.module.css"

export function ToastHost(): ReactNode {
  const { toasts } = useWorkbench()

  return (
    <div className={styles.host}>
      {toasts.map(item => (
        <div key={item.id} className={styles.toast}>
          <span className={cx(styles.dot, colorClass[levelColor[item.level]])} />
          <span className={styles.body}>
            <Text selectable>{item.title}</Text>
            {item.body === undefined
              ? null
              : <Text size="sm" tone="muted" selectable>{item.body}</Text>}
          </span>
        </div>
      ))}
    </div>
  )
}
