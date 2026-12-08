import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./icon-button.module.css"

const variantClass = {
  primary: styles.iconPrimary,
  secondary: styles.iconSecondary,
  ghost: styles.iconGhost,
  danger: styles.iconDanger,
}

const sizeClass = {
  sm: styles.iconSm,
  md: styles.iconMd,
}

export interface IconButtonProps {
  label: string
  variant?: keyof typeof variantClass
  size?: keyof typeof sizeClass
  active?: boolean
  disabled?: boolean
  badge?: number
  onClick?: () => void
  className?: string
  children?: ReactNode
}

export function IconButton({ label, variant = "ghost", size = "md", active, disabled, badge, onClick, className, children }: Readonly<IconButtonProps>): ReactNode {
  return (
    <button
      className={cx(styles.iconButton, variantClass[variant], sizeClass[size], active === true && styles.iconActive, className)}
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      {badge === undefined || badge <= 0
        ? null
        : <span className={styles.iconBadge}>{badge}</span>}
    </button>
  )
}
