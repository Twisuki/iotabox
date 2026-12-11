import type { ReactNode } from "react"
import type { ColorName } from "../lib/color"
import { colorClass } from "../lib/color"
import { cx } from "../lib/cx"
import styles from "./badge.module.css"

const variantClass = {
  soft: styles.soft,
  outline: styles.outline,
  solid: styles.solid,
}

export interface BadgeProps {
  variant?: keyof typeof variantClass
  color?: ColorName
  className?: string
  children?: ReactNode
}

export function Badge({ variant = "soft", color = "neutral", className, children }: Readonly<BadgeProps>): ReactNode {
  return (
    <span className={cx(styles.badge, variantClass[variant], colorClass[color], className)}>
      {children}
    </span>
  )
}
