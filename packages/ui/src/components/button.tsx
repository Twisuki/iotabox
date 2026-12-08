import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./button.module.css"
import { Spinner } from "./spinner"

const variantClass = {
  primary: styles.buttonPrimary,
  secondary: styles.buttonSecondary,
  ghost: styles.buttonGhost,
  danger: styles.buttonDanger,
}

const sizeClass = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
}

export interface ButtonProps {
  variant?: keyof typeof variantClass
  size?: keyof typeof sizeClass
  icon?: ReactNode
  disabled?: boolean
  loading?: boolean
  onClick?: () => void
  className?: string
  children?: ReactNode
}

export function Button({ variant = "secondary", size = "md", icon, disabled, loading, onClick, className, children }: Readonly<ButtonProps>): ReactNode {
  let leading: ReactNode = null
  if (loading === true)
    leading = <Spinner size="sm" />
  else if (icon !== undefined)
    leading = <span className={styles.icon}>{icon}</span>

  return (
    <button
      className={cx(styles.button, variantClass[variant], sizeClass[size], className)}
      type="button"
      disabled={disabled === true || loading === true}
      onClick={onClick}
    >
      {leading}
      {children}
    </button>
  )
}
