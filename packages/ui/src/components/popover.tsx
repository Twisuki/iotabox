import type { CSSProperties, ReactNode } from "react"
import { useEffect, useLayoutEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { cx } from "../lib/cx"
import styles from "./popover.module.css"

const VIEWPORT_MARGIN = 8
const TRIGGER_GAP = 4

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
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open)
      return

    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target as Node
      const insideTrigger = rootRef.current?.contains(target) === true
      const insidePanel = panelRef.current?.contains(target) === true
      if (insideTrigger || insidePanel)
        return

      onOpenChange(false)
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape")
        onOpenChange(false)
    }

    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)

    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open, onOpenChange])

  useLayoutEffect(() => {
    if (!open)
      return

    const trigger = rootRef.current
    const panel = panelRef.current
    if (trigger === null || panel === null)
      return

    const place = (): void => {
      const anchor = trigger.getBoundingClientRect()
      const size = panel.getBoundingClientRect()
      const left = Math.min(
        Math.max(align === "end"
          ? anchor.right - size.width
          : anchor.left, VIEWPORT_MARGIN),
        window.innerWidth - size.width - VIEWPORT_MARGIN,
      )
      const below = anchor.bottom + TRIGGER_GAP
      const above = anchor.top - TRIGGER_GAP - size.height
      const top = below + size.height > window.innerHeight - VIEWPORT_MARGIN && above > VIEWPORT_MARGIN
        ? above
        : below

      panel.style.left = `${left}px`
      panel.style.top = `${top}px`
    }

    place()
    window.addEventListener("resize", place)
    window.addEventListener("scroll", place, true)

    return () => {
      window.removeEventListener("resize", place)
      window.removeEventListener("scroll", place, true)
    }
  }, [open, align, width])

  const panelStyle: CSSProperties = width === undefined
    ? {}
    : { width, minWidth: width }

  return (
    <div className={styles.popover} ref={rootRef}>
      <div className={styles.popoverTrigger} onClick={() => onOpenChange(!open)}>
        {trigger}
      </div>
      {createPortal(
        <div
          ref={panelRef}
          className={cx(styles.popoverPanel, open === true && styles.popoverOpen)}
          style={panelStyle}
        >
          {children}
        </div>,
        document.body,
      )}
    </div>
  )
}
