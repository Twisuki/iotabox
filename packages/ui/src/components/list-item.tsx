import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./list-item.module.css"
import { Text } from "./text"

export interface ListItemProps {
  icon?: ReactNode
  title: ReactNode
  description?: ReactNode
  /** 标题列固定宽度, 用于让右侧附加区域对齐 */
  titleWidth?: number | string
  /** 原生 title, 内容被截断时用于展示全文 */
  tooltip?: string
  /** 标题右侧的附加区域, 例如进度块 */
  side?: ReactNode
  actions?: ReactNode
  revealActions?: boolean
  selected?: boolean
  onClick?: () => void
  className?: string
}

export function ListItem({ icon, title, description, titleWidth, tooltip, side, actions, revealActions, selected, onClick, className }: Readonly<ListItemProps>): ReactNode {
  const content = (
    <>
      {icon === undefined
        ? null
        : <span className={styles.icon}>{icon}</span>}
      <span
        className={styles.text}
        style={titleWidth === undefined
          ? undefined
          : {
              flex: "0 0 auto",
              width: typeof titleWidth === "number"
                ? `${titleWidth}px`
                : titleWidth,
            }}
      >
        <Text truncate>{title}</Text>
        {description === undefined
          ? null
          : <Text size="sm" tone="muted" truncate>{description}</Text>}
      </span>
      {side === undefined
        ? null
        : <span className={styles.side}>{side}</span>}
    </>
  )

  return (
    <li className={cx(styles.item, selected === true && styles.selected, onClick !== undefined && styles.interactive, revealActions === true && styles.reveal, className)}>
      {onClick === undefined
        ? <div className={styles.main} title={tooltip}>{content}</div>
        : (
            <button className={styles.main} type="button" title={tooltip} onClick={onClick}>
              {content}
            </button>
          )}
      {actions === undefined
        ? null
        : <span className={styles.actions}>{actions}</span>}
    </li>
  )
}
