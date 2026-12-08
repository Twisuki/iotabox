import type { ReactNode } from "react"
import type { Space } from "../lib/space"
import { cx } from "../lib/cx"
import { marginClass, paddingClass } from "../lib/space"
import styles from "./box.module.css"

export interface BoxProps {
  padding?: Space
  margin?: Space
  grow?: boolean
  width?: number | string
  className?: string
  children?: ReactNode
}

export function Box({ padding, margin, grow, width, className, children }: Readonly<BoxProps>): ReactNode {
  return (
    <div
      className={cx(
        styles.box,
        padding === undefined
          ? undefined
          : paddingClass[padding],
        margin === undefined
          ? undefined
          : marginClass[margin],
        grow === true && styles.grow,
        className,
      )}
      style={width === undefined
        ? undefined
        : {
            width: typeof width === "number"
              ? `${width}px`
              : width,
          }}
    >
      {children}
    </div>
  )
}
