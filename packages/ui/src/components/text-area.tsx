import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./text-area.module.css"

export interface TextAreaProps {
  id?: string
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
  mono?: boolean
  rows?: number
  className?: string
}

export function TextArea({ id, value, onChange, placeholder, invalid, disabled, mono, rows = 3, className }: Readonly<TextAreaProps>): ReactNode {
  return (
    <textarea
      id={id}
      className={cx(
        styles.textArea,
        invalid === true && styles.invalid,
        mono === true && styles.mono,
        className,
      )}
      rows={rows}
      value={value ?? ""}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(event) => {
        onChange?.(event.target.value)
      }}
    />
  )
}
