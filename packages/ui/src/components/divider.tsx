import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./divider.module.css"

const orientationClass = {
  horizontal: styles.horizontal,
  vertical: styles.vertical,
}

export interface DividerProps {
  orientation?: keyof typeof orientationClass
  className?: string
}

export function Divider({ orientation = "horizontal", className }: Readonly<DividerProps>): ReactNode {
  return <div role="separator" aria-orientation={orientation} className={cx(styles.divider, orientationClass[orientation], className)} />
}
