import type { ReactNode } from "react"
import type { ColorName } from "../lib/color"
import { colorClass } from "../lib/color"
import { cx } from "../lib/cx"
import styles from "./icon-button.module.css"

const variantClass = {
  solid: styles.solid,
  soft: styles.soft,
  outline: styles.outline,
  ghost: styles.ghost,
}

const sizeClass = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
}

export interface IconButtonProps {
  label: string
  variant?: keyof typeof variantClass
  color?: ColorName
  size?: keyof typeof sizeClass
  active?: boolean
  disabled?: boolean
  badge?: number
  onClick?: () => void
  className?: string
  children?: ReactNode
}

export function IconButton({ label, variant = "ghost", color = "neutral", size = "md", active, disabled, badge, onClick, className, children }: Readonly<IconButtonProps>): ReactNode {
  return (
    <button
      className={cx(
        styles.iconButton,
        variantClass[variant],
        colorClass[color],
        sizeClass[size],
        active === true && styles.active,
        className,
      )}
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      {badge === undefined || badge <= 0
        ? null
        : <span className={styles.badge}>{badge}</span>}
    </button>
  )
}
