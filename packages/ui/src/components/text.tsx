import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./text.module.css"

const variantClass = {
  title: styles.title,
  subtitle: styles.subtitle,
  body: styles.body,
  caption: styles.caption,
  label: styles.label,
  code: styles.code,
}

const toneClass = {
  default: styles.toneDefault,
  muted: styles.toneMuted,
  accent: styles.toneAccent,
  success: styles.toneSuccess,
  warn: styles.toneWarn,
  danger: styles.toneDanger,
}

export interface TextProps {
  variant?: keyof typeof variantClass
  tone?: keyof typeof toneClass
  truncate?: boolean
  className?: string
  children?: ReactNode
}

export function Text({ variant = "body", tone = "default", truncate, className, children }: Readonly<TextProps>): ReactNode {
  return (
    <span
      className={cx(
        styles.text,
        variantClass[variant],
        toneClass[tone],
        truncate === true && styles.truncate,
        className,
      )}
    >
      {children}
    </span>
  )
}
