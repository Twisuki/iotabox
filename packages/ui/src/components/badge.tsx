import type { CSSProperties, ReactNode } from "react"
import type { Tone } from "../lib/tone"
import { cx } from "../lib/cx"
import { toneOnVariable, toneVariable } from "../lib/tone"
import styles from "./badge.module.css"

const variantClass = {
  soft: styles.soft,
  outline: styles.outline,
  solid: styles.solid,
}

export interface BadgeProps {
  variant?: keyof typeof variantClass
  tone?: Tone
  className?: string
  children?: ReactNode
}

export function Badge({ variant = "soft", tone = "default", className, children }: Readonly<BadgeProps>): ReactNode {
  const style = {
    "--badge-tone": toneVariable[tone],
    "--badge-on": toneOnVariable[tone],
  } as CSSProperties

  return (
    <span className={cx(styles.badge, variantClass[variant], className)} style={style}>
      {children}
    </span>
  )
}
