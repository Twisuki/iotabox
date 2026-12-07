import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./flex.module.css"

export type Space = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

const gapClass: Record<Space, string | undefined> = {
  1: styles.gap1,
  2: styles.gap2,
  3: styles.gap3,
  4: styles.gap4,
  5: styles.gap5,
  6: styles.gap6,
  7: styles.gap7,
  8: styles.gap8,
  9: styles.gap9,
}

const alignClass = {
  start: styles.alignStart,
  center: styles.alignCenter,
  end: styles.alignEnd,
  stretch: styles.alignStretch,
}

const justifyClass = {
  start: styles.justifyStart,
  center: styles.justifyCenter,
  end: styles.justifyEnd,
  between: styles.justifyBetween,
}

export interface FlexProps {
  direction?: "row" | "column"
  gap?: Space
  align?: keyof typeof alignClass
  justify?: keyof typeof justifyClass
  wrap?: boolean
  grow?: boolean
  className?: string
  children?: ReactNode
}

export function Flex({ direction = "row", gap, align, justify, wrap, grow, className, children }: Readonly<FlexProps>): ReactNode {
  return (
    <div
      className={cx(
        styles.flex,
        direction === "row"
          ? styles.row
          : styles.column,
        gap === undefined
          ? undefined
          : gapClass[gap],
        align === undefined
          ? undefined
          : alignClass[align],
        justify === undefined
          ? undefined
          : justifyClass[justify],
        wrap === true && styles.wrap,
        grow === true && styles.grow,
        className,
      )}
    >
      {children}
    </div>
  )
}
