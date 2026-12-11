import type { ReactNode } from "react"
import { cx } from "../lib/cx"
import styles from "./field.module.css"
import { Text } from "./text"

export interface FieldProps {
  label?: ReactNode
  hint?: ReactNode
  error?: ReactNode
  required?: boolean
  htmlFor?: string
  className?: string
  children?: ReactNode
}

export function Field({ label, hint, error, required, htmlFor, className, children }: Readonly<FieldProps>): ReactNode {
  const message = error === undefined
    ? hint
    : error

  return (
    <div className={cx(styles.field, className)}>
      {label === undefined
        ? null
        : (
            <label className={styles.label} htmlFor={htmlFor}>
              {label}
              {required === true
                ? <span className={styles.required} aria-hidden="true">*</span>
                : null}
            </label>
          )}
      {children}
      {message === undefined
        ? null
        : (
            <Text
              size="sm"
              tone="muted"
              color={error === undefined
                ? undefined
                : "red"}
            >
              {message}
            </Text>
          )}
    </div>
  )
}
