import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./checkbox.module.css"

export interface CheckboxProps {
  checked?: boolean
  onChange?: (checked: boolean) => void
  label?: ReactNode
  disabled?: boolean
  className?: string
}

export function Checkbox({ checked, onChange, label, disabled, className }: Readonly<CheckboxProps>): ReactNode {
  return (
    <label className={cx(styles.checkbox, disabled === true && styles.disabled, className)}>
      <span className={styles.box}>
        <input
          className={styles.input}
          type="checkbox"
          checked={checked ?? false}
          disabled={disabled}
          onChange={(event) => {
            onChange?.(event.target.checked)
          }}
        />
        <span className={styles.mark} aria-hidden="true" />
      </span>
      {label === undefined
        ? null
        : <span className={styles.label}>{label}</span>}
    </label>
  )
}
