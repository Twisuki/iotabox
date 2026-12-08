import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./input.module.css"

export interface InputProps {
  id?: string
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
  mono?: boolean
  className?: string
}

export function Input({ id, value, onChange, placeholder, invalid, disabled, mono, className }: Readonly<InputProps>): ReactNode {
  return (
    <input
      id={id}
      className={cx(
        styles.input,
        invalid === true && styles.invalid,
        mono === true && styles.mono,
        className,
      )}
      type="text"
      value={value ?? ""}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(event) => {
        onChange?.(event.target.value)
      }}
    />
  )
}
