import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./spinner.module.css"

const sizeClass = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
}

export interface SpinnerProps {
  size?: keyof typeof sizeClass
  className?: string
}

export function Spinner({ size = "md", className }: Readonly<SpinnerProps>): ReactNode {
  return (
    <span
      aria-hidden="true"
      className={cx(styles.spinner, sizeClass[size], className)}
    />
  )
}
