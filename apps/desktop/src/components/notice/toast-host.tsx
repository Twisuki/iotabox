import type { ReactNode } from "react"
import { useWorkbench } from "@/hooks/workbench"
import styles from "./toast-host.module.css"

export function ToastHost(): ReactNode {
  const { toasts, removeToast } = useWorkbench()

  return (
    <div className={styles.host} role="status" aria-live="polite">
      {toasts.map(item => (
        <button
          key={item.id}
          className={styles.toast}
          type="button"
          title="点击关闭"
          onClick={() => removeToast(item.id)}
        >
          {item.text}
        </button>
      ))}
    </div>
  )
}
