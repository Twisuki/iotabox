import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx } from "@iotabox/ui"
import styles from "../agent.module.css"

export function Caret({ open }: Readonly<{ open: boolean }>): ReactNode {
  return (
    <span className={cx(styles.caret, open && styles.caretOpen)} aria-hidden="true">
      <Icon name="nav.chevron-right" />
    </span>
  )
}
