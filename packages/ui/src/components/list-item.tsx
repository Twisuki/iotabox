import type { ReactNode } from "react"
import { useId } from "react"
import { cx } from "../lib/cx"
import { useTooltip } from "../lib/tooltip"
import styles from "./list-item.module.css"
import { Text } from "./text"
import { TooltipPanel } from "./tooltip"

export interface ListItemProps {
  icon?: ReactNode
  title: ReactNode
  description?: ReactNode
  /** 放行描述文本的选中, 用于路径等信息 */
  selectableDescription?: boolean
  /** 标题列固定宽度, 用于让右侧附加区域对齐 */
  titleWidth?: number | string
  /** 内容被截断时展示的提示浮层 */
  tooltip?: ReactNode
  /** 标题右侧的附加区域, 例如进度块 */
  side?: ReactNode
  actions?: ReactNode
  revealActions?: boolean
  /** 紧凑行高, 与侧边栏条目一致 */
  dense?: boolean
  selected?: boolean
  onClick?: () => void
  className?: string
}

export function ListItem({ icon, title, description, selectableDescription, titleWidth, tooltip, side, actions, revealActions, dense, selected, onClick, className }: Readonly<ListItemProps>): ReactNode {
  const { open, anchorRef, triggerProps } = useTooltip<HTMLLIElement>()
  const tooltipId = useId()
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
          : <Text size="sm" tone="muted" truncate selectable={selectableDescription}>{description}</Text>}
      </span>
      {side === undefined
        ? null
        : <span className={styles.side}>{side}</span>}
    </>
  )

  return (
    <>
      <li
        ref={anchorRef}
        aria-describedby={open && tooltip !== undefined
          ? tooltipId
          : undefined}
        className={cx(styles.item, dense === true && styles.dense, selected === true && styles.selected, onClick !== undefined && styles.interactive, revealActions === true && styles.reveal, className)}
        {...tooltip === undefined
          ? {}
          : triggerProps}
      >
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
      {tooltip === undefined
        ? null
        : <TooltipPanel open={open} anchorRef={anchorRef} content={tooltip} id={tooltipId} />}
    </>
  )
}
