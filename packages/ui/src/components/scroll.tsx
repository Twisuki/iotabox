import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./scroll.module.css"

const axisClass = {
  y: styles.axisY,
  x: styles.axisX,
  both: styles.axisBoth,
}

export interface ScrollProps {
  axis?: keyof typeof axisClass
  maxHeight?: number
  grow?: boolean
  className?: string
  children?: ReactNode
}

export function Scroll({ axis = "y", maxHeight, grow, className, children }: Readonly<ScrollProps>): ReactNode {
  return (
    <div
      className={cx(
        styles.scroll,
        axisClass[axis],
        grow === true && styles.grow,
        className,
      )}
      style={maxHeight === undefined
        ? undefined
        : { maxHeight }}
    >
      {children}
    </div>
  )
}
