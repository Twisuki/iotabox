import type { Context } from "@iotabox/types"
import type { ReactNode } from "react"
import styles from "./styles.module.css"

export type PluginComponent = (props: { ctx: Context }) => ReactNode

export type Space = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9

function cls(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ")
}

const gapClass = {
  1: styles.gap1,
  2: styles.gap2,
  3: styles.gap3,
  4: styles.gap4,
  5: styles.gap5,
  6: styles.gap6,
  7: styles.gap7,
  8: styles.gap8,
  9: styles.gap9,
}

const alignClass = {
  start: styles.alignStart,
  center: styles.alignCenter,
  end: styles.alignEnd,
  stretch: styles.alignStretch,
}

const justifyClass = {
  start: styles.justifyStart,
  center: styles.justifyCenter,
  end: styles.justifyEnd,
  between: styles.justifyBetween,
}

const buttonVariantClass = {
  primary: styles.buttonPrimary,
  secondary: styles.buttonSecondary,
  ghost: styles.buttonGhost,
  danger: styles.buttonDanger,
}

const buttonSizeClass = {
  sm: styles.sizeSm,
  md: styles.sizeMd,
  lg: styles.sizeLg,
}

const textVariantClass = {
  title: styles.title,
  subtitle: styles.subtitle,
  body: styles.body,
  caption: styles.caption,
  label: styles.label,
  code: styles.code,
}

const textToneClass = {
  default: styles.toneDefault,
  muted: styles.toneMuted,
  accent: styles.toneAccent,
  success: styles.toneSuccess,
  warn: styles.toneWarn,
  danger: styles.toneDanger,
}

export interface FlexProps {
  direction?: "row" | "column"
  gap?: Space
  align?: keyof typeof alignClass
  justify?: keyof typeof justifyClass
  wrap?: boolean
  grow?: boolean
  className?: string
  children?: ReactNode
}

export function Flex({ direction = "row", gap, align, justify, wrap, grow, className, children }: Readonly<FlexProps>): ReactNode {
  return (
    <div
      className={cls(
        styles.flex,
        direction === "row"
          ? styles.row
          : styles.column,
        gap === undefined
          ? undefined
          : gapClass[gap],
        align === undefined
          ? undefined
          : alignClass[align],
        justify === undefined
          ? undefined
          : justifyClass[justify],
        wrap === true && styles.wrap,
        grow === true && styles.grow,
        className,
      )}
    >
      {children}
    </div>
  )
}

export interface TextProps {
  variant?: keyof typeof textVariantClass
  tone?: keyof typeof textToneClass
  truncate?: boolean
  className?: string
  children?: ReactNode
}

export function Text({ variant = "body", tone = "default", truncate, className, children }: Readonly<TextProps>): ReactNode {
  return (
    <span
      className={cls(
        styles.text,
        textVariantClass[variant],
        textToneClass[tone],
        truncate === true && styles.truncate,
        className,
      )}
    >
      {children}
    </span>
  )
}

export interface ButtonProps {
  variant?: keyof typeof buttonVariantClass
  size?: keyof typeof buttonSizeClass
  disabled?: boolean
  loading?: boolean
  onClick?: () => void
  className?: string
  children?: ReactNode
}

export function Button({ variant = "secondary", size = "md", disabled, loading, onClick, className, children }: Readonly<ButtonProps>): ReactNode {
  return (
    <button
      className={cls(styles.button, buttonVariantClass[variant], buttonSizeClass[size], className)}
      type="button"
      disabled={disabled ?? loading}
      onClick={onClick}
    >
      {loading === true
        ? <span className={styles.spinner} aria-hidden="true" />
        : null}
      {children}
    </button>
  )
}
