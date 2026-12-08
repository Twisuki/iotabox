import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./list.module.css"

export interface ListProps {
  dividers?: boolean
  className?: string
  children?: ReactNode
}

export function List({ dividers, className, children }: Readonly<ListProps>): ReactNode {
  return (
    <ul className={cx(styles.list, dividers === true && styles.dividers, className)}>
      {children}
    </ul>
  )
}
