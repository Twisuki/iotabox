import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./empty.module.css"
import { Text } from "./text"

export interface EmptyProps {
  title: ReactNode
  description?: ReactNode
  /** 放行描述文本的选中, 用于错误信息 */
  selectable?: boolean
  icon?: ReactNode
  className?: string
}

export function Empty({ title, description, selectable, icon, className }: Readonly<EmptyProps>): ReactNode {
  return (
    <div className={cx(styles.empty, className)}>
      {icon === undefined
        ? null
        : <span className={styles.icon}>{icon}</span>}
      <Text strong>{title}</Text>
      {description === undefined
        ? null
        : <Text size="sm" tone="muted" selectable={selectable}>{description}</Text>}
    </div>
  )
}
