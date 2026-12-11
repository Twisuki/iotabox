import type { ReactNode } from "react"
import type { ColorName } from "../lib/color"
import type { Tone } from "../lib/tone"
import { colorClass } from "../lib/color"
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
  color?: ColorName
  mono?: boolean
  strong?: boolean
  truncate?: boolean
  /** 原生 title, 截断时用于展示全文 */
  title?: string
  className?: string
  children?: ReactNode
}

export function Text({ size = "md", tone = "default", color, mono, strong, truncate, title, className, children }: Readonly<TextProps>): ReactNode {
  return (
    <span
      title={title}
      className={cx(
        styles.text,
        sizeClass[size],
        color === undefined
          ? toneClass[tone]
          : cx(colorClass[color], styles.color),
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
