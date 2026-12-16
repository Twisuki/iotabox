import type { ReactNode } from "react"
import type { Space } from "../lib/space"
import { cx } from "../lib/cx"
import { paddingClass } from "../lib/space"
import { Heading } from "./heading"
import styles from "./panel.module.css"
import { Scroll } from "./scroll"

export interface PanelProps {
  title?: ReactNode
  actions?: ReactNode
  padding?: Space
  bordered?: boolean
  scroll?: boolean
  className?: string
  children?: ReactNode
}

export function Panel({ title, actions, padding = 4, bordered = true, scroll, className, children }: Readonly<PanelProps>): ReactNode {
  const hasHeader = title !== undefined || actions !== undefined

  return (
    <section className={cx(styles.panel, bordered === true && styles.bordered, className)}>
      {hasHeader
        ? (
            <header className={styles.header}>
              <Heading level={3}>{title}</Heading>
              {actions === undefined
                ? null
                : <div className={styles.actions}>{actions}</div>}
            </header>
          )
        : null}
      {scroll === true
        ? (
            <Scroll grow className={cx(styles.scroll, paddingClass[padding])}>
              {children}
            </Scroll>
          )
        : (
            <div className={cx(styles.content, paddingClass[padding])}>
              {children}
            </div>
          )}
    </section>
  )
}
