import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./progress.module.css"

export interface ProgressProps {
  /** 0 到 1, 省略表示不确定进度 */
  value?: number
  className?: string
}

export function Progress({ value, className }: Readonly<ProgressProps>): ReactNode {
  const determinate = typeof value === "number"
  const percent = determinate
    ? Math.min(Math.max(value, 0), 1) * 100
    : 0

  return (
    <span
      className={cx(styles.progress, className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={determinate
        ? Math.round(percent)
        : undefined}
    >
      <span
        className={cx(styles.fill, determinate === false && styles.indeterminate)}
        style={determinate
          ? { width: `${percent}%` }
          : undefined}
      />
    </span>
  )
}
