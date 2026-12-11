import type { ReactNode } from "react"
import type { Space } from "../lib/space"
import { cx } from "../lib/cx"
import { gapClass } from "../lib/space"
import styles from "./list.module.css"

export interface ListProps {
  dividers?: boolean
  gap?: Space
  className?: string
  children?: ReactNode
}

export function List({ dividers, gap, className, children }: Readonly<ListProps>): ReactNode {
  return (
    <ul className={cx(styles.list, dividers === true && styles.dividers, gap === undefined
      ? undefined
      : gapClass[gap], className)}
    >
      {children}
    </ul>
  )
}
