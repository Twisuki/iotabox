import type { ReactNode } from "react"
import { useEffect, useRef } from "react"
import { cx } from "../lib/cx"
import styles from "./popover.module.css"

export interface PopoverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  trigger: ReactNode
  align?: "start" | "end"
  width?: number
  children?: ReactNode
}

export function Popover({ open, onOpenChange, trigger, align = "end", width, children }: Readonly<PopoverProps>): ReactNode {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open)
      return

    const onPointerDown = (event: PointerEvent): void => {
      const root = rootRef.current
      if (root !== null && !root.contains(event.target as Node))
        onOpenChange(false)
    }

    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [open, onOpenChange])

  return (
    <div className={styles.popover} ref={rootRef}>
      <div className={styles.popoverTrigger} onClick={() => onOpenChange(!open)}>
        {trigger}
      </div>
      <div
        className={cx(
          styles.popoverPanel,
          align === "end"
            ? styles.popoverEnd
            : styles.popoverStart,
          open === true && styles.popoverOpen,
        )}
        style={width === undefined
          ? undefined
          : { width }}
      >
        {children}
      </div>
    </div>
  )
}
