import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./select.module.css"

const ICON = 14

export function Chevron({ open }: Readonly<{ open: boolean }>): ReactNode {
  return (
    <svg className={cx(styles.chevron, open && styles.chevronOpen)} width={ICON} height={ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9l6 6l6 -6" />
    </svg>
  )
}

export function Check(): ReactNode {
  return (
    <svg className={styles.check} width={ICON} height={ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l5 5l9 -9" />
    </svg>
  )
}
