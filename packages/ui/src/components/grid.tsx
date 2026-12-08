import type { ReactNode } from "react"
import type { Space } from "../lib/space"
import { cx } from "../lib/cx"
import { gapClass } from "../lib/space"
import styles from "./grid.module.css"

export interface GridProps {
  columns?: number
  gap?: Space
  grow?: boolean
  className?: string
  children?: ReactNode
}

export function Grid({ columns = 1, gap, grow, className, children }: Readonly<GridProps>): ReactNode {
  return (
    <div
      className={cx(
        styles.grid,
        gap === undefined
          ? undefined
          : gapClass[gap],
        grow === true && styles.grow,
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {children}
    </div>
  )
}
