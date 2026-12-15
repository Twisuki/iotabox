import type { ReactNode } from "react"
import { cx } from "@iotabox/ui"
import styles from "./date-input.module.css"

export interface DateInputProps {
  value: string
  kind?: "date" | "time"
  label: string
  className?: string
  onChange: (value: string) => void
}

export function DateInput({ value, kind = "date", label, className, onChange }: Readonly<DateInputProps>): ReactNode {
  return (
    <input
      type={kind}
      className={cx(styles.input, className)}
      value={value}
      aria-label={label}
      onChange={(event) => {
        onChange(event.target.value)
      }}
    />
  )
}
