import type { ReactNode } from "react"
import { cx } from "@iotabox/ui"
import { useState } from "react"
import { acceleratorOf, isSafeAccelerator, setShortcutRecording } from "@/runtime/keyboard"
import styles from "./shortcut-input.module.css"

export function ShortcutInput({ value, onChange }: Readonly<{
  value: string
  onChange: (next: string) => void
}>): ReactNode {
  const [recording, setRecording] = useState(false)

  const stop = (): void => {
    setRecording(false)
    setShortcutRecording(false)
  }

  return (
    <button
      className={cx(styles.shortcut, recording && styles.shortcutActive)}
      type="button"
      onClick={() => {
        setRecording(true)
        setShortcutRecording(true)
      }}
      onBlur={stop}
      onKeyDown={(event) => {
        if (!recording)
          return

        event.preventDefault()
        event.stopPropagation()

        if (event.key === "Escape") {
          stop()
          return
        }

        const accelerator = acceleratorOf(event)
        if (accelerator === null || !isSafeAccelerator(accelerator))
          return

        stop()
        onChange(accelerator)
      }}
    >
      {recording
        ? "按下组合键"
        : (value === ""
            ? "未设置"
            : value)}
    </button>
  )
}
