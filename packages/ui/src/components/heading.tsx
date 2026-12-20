import type { ReactNode } from "react"
import type { Tone } from "../lib/tone"
import { cx } from "../lib/cx"
import { toneClass } from "../lib/tone"
import styles from "./heading.module.css"

const levelClass = {
  1: styles.level1,
  2: styles.level2,
  3: styles.level3,
  4: styles.level4,
}

const tagByLevel = {
  1: "h1",
  2: "h2",
  3: "h3",
  4: "h4",
} as const

export interface HeadingProps {
  level?: keyof typeof levelClass
  tone?: Tone
  truncate?: boolean
  /** 放行文本选中, 用于需要复制的标题 */
  selectable?: boolean
  className?: string
  children?: ReactNode
}

export function Heading({ level = 2, tone = "default", truncate, selectable, className, children }: Readonly<HeadingProps>): ReactNode {
  const Tag = tagByLevel[level]

  return (
    <Tag
      className={cx(
        styles.heading,
        levelClass[level],
        toneClass[tone],
        truncate === true && styles.truncate,
        selectable === true && styles.selectable,
        className,
      )}
    >
      {children}
    </Tag>
  )
}
