import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./select.module.css"

export interface SelectOption {
  value: string
  label: string
}

export interface SelectProps {
  value?: string
  options: readonly SelectOption[]
  onChange?: (value: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

export function Select({ value, options, onChange, placeholder, disabled, className }: Readonly<SelectProps>): ReactNode {
  const current = value ?? ""

  return (
    <select
      className={cx(styles.select, className)}
      value={current}
      disabled={disabled}
      onChange={(event) => {
        onChange?.(event.target.value)
      }}
    >
      {placeholder === undefined
        ? null
        : (
            <option value="" disabled hidden>
              {placeholder}
            </option>
          )}
      {options.map(option => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}
