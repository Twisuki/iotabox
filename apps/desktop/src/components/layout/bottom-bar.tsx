import type { ReactNode } from "react"
import { cx } from "@iotabox/ui"
import styles from "./bottom-bar.module.css"
import { NotificationCenter } from "./notification-center"
import { TaskCenter } from "./task-center"

export function BottomBar({ className }: Readonly<{ className?: string }>): ReactNode {
  return (
    <footer className={cx(styles.bar, className)}>
      <div className={styles.left} />
      <TaskCenter />
      <NotificationCenter />
    </footer>
  )
}
