import type { CSSProperties, PointerEvent, ReactNode } from "react"
import { cx } from "../lib/cx"
import { Text } from "./text"
import styles from "./widget.module.css"

export interface WidgetProps {
  /** card: header 与 content 两段底色; immersive: 同底色铺满, 无内边距 */
  variant?: "card" | "immersive"
  className?: string
  style?: CSSProperties
  children?: ReactNode
}

export function Widget({ variant = "card", className, style, children }: Readonly<WidgetProps>): ReactNode {
  return (
    <div
      className={cx(styles.widget, variant === "immersive" && styles.immersive, className)}
      style={style}
    >
      {children}
    </div>
  )
}

export interface WidgetHeaderProps {
  icon?: ReactNode
  title?: ReactNode
  /** 右侧动作区, 通常是 WidgetActions */
  actions?: ReactNode
  /** 在 header 非按钮区域按下时触发, 供宿主挂拖拽 */
  onPointerDown?: (event: PointerEvent<HTMLDivElement>) => void
  className?: string
  children?: ReactNode
}

export function WidgetHeader({ icon, title, actions, onPointerDown, className, children }: Readonly<WidgetHeaderProps>): ReactNode {
  return (
    <div
      className={cx(styles.header, className)}
      onPointerDown={(event) => {
        if (onPointerDown === undefined)
          return
        if ((event.target as Element).closest("button") !== null)
          return
        onPointerDown(event)
      }}
    >
      {icon === undefined
        ? null
        : <span className={styles.icon}>{icon}</span>}
      {title === undefined
        ? null
        : <Text truncate className={styles.title}>{title}</Text>}
      {children}
      {actions}
    </div>
  )
}

export interface WidgetActionsProps {
  className?: string
  children?: ReactNode
}

export function WidgetActions({ className, children }: Readonly<WidgetActionsProps>): ReactNode {
  return (
    <div className={cx(styles.actions, className)}>
      {children}
    </div>
  )
}

export interface WidgetContentProps {
  className?: string
  children?: ReactNode
}

export function WidgetContent({ className, children }: Readonly<WidgetContentProps>): ReactNode {
  return (
    <div className={cx(styles.content, className)}>
      {children}
    </div>
  )
}
