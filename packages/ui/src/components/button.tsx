import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./button.module.css"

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
  disabled?: boolean
  loading?: boolean
  onClick?: () => void
  className?: string
  children?: ReactNode
}

export function Button({ variant = "secondary", size = "md", disabled, loading, onClick, className, children }: Readonly<ButtonProps>): ReactNode {
  return (
    <button
      className={cx(styles.button, variantClass[variant], sizeClass[size], className)}
      type="button"
      disabled={disabled ?? loading}
      onClick={onClick}
    >
      {loading === true
        ? <span className={styles.spinner} aria-hidden="true" />
        : null}
      {children}
    </button>
  )
}
