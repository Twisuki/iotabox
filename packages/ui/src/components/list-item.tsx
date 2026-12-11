import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./list-item.module.css"
import { Text } from "./text"

export interface ListItemProps {
  icon?: ReactNode
  title: ReactNode
  description?: ReactNode
  extra?: ReactNode
  actions?: ReactNode
  revealActions?: boolean
  selected?: boolean
  onClick?: () => void
  className?: string
}

export function ListItem({ icon, title, description, extra, actions, revealActions, selected, onClick, className }: Readonly<ListItemProps>): ReactNode {
  const content = (
    <>
      {icon === undefined
        ? null
        : <span className={styles.icon}>{icon}</span>}
      <span className={styles.text}>
        <Text truncate>{title}</Text>
        {description === undefined
          ? null
          : <Text size="sm" tone="muted" truncate>{description}</Text>}
        {extra === undefined
          ? null
          : extra}
      </span>
    </>
  )

  return (
    <li className={cx(styles.item, selected === true && styles.selected, onClick !== undefined && styles.interactive, revealActions === true && styles.reveal, className)}>
      {onClick === undefined
        ? <div className={styles.main}>{content}</div>
        : (
            <button className={styles.main} type="button" onClick={onClick}>
              {content}
            </button>
          )}
      {actions === undefined
        ? null
        : <span className={styles.actions}>{actions}</span>}
    </li>
  )
}
