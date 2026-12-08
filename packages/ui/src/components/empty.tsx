import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./empty.module.css"
import { Text } from "./text"

export interface EmptyProps {
  title: ReactNode
  description?: ReactNode
  icon?: ReactNode
  className?: string
}

export function Empty({ title, description, icon, className }: Readonly<EmptyProps>): ReactNode {
  return (
    <div className={cx(styles.empty, className)}>
      {icon === undefined
        ? null
        : <span className={styles.icon}>{icon}</span>}
      <Text strong>{title}</Text>
      {description === undefined
        ? null
        : <Text size="sm" tone="muted">{description}</Text>}
    </div>
  )
}
