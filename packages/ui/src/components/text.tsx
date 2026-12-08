import type { ReactNode } from "react"
import type { Tone } from "../lib/tone"
import { cx } from "../lib/cx"
import { toneClass } from "../lib/tone"
import styles from "./text.module.css"

const sizeClass = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
}

export interface TextProps {
  size?: keyof typeof sizeClass
  tone?: Tone
  mono?: boolean
  strong?: boolean
  truncate?: boolean
  className?: string
  children?: ReactNode
}

export function Text({ size = "md", tone = "default", mono, strong, truncate, className, children }: Readonly<TextProps>): ReactNode {
  return (
    <span
      className={cx(
        styles.text,
        sizeClass[size],
        toneClass[tone],
        mono === true && styles.mono,
        strong === true && styles.strong,
        truncate === true && styles.truncate,
        className,
      )}
    >
      {children}
    </span>
  )
}
