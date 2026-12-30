import type { CSSProperties, ReactNode } from "react"
import { useEffect, useLayoutEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { cx } from "../lib/cx"
import { useOverlayHost } from "../lib/overlay"
import styles from "./context-menu.module.css"

const VIEWPORT_MARGIN = 8

export interface ContextMenuAction {
  id: string
  label: string
  icon?: ReactNode
  shortcut?: string
  danger?: boolean
  disabled?: boolean
  onSelect?: () => void
}

export interface ContextMenuSeparator {
  id: string
  separator: true
}

export type ContextMenuItem = ContextMenuAction | ContextMenuSeparator

export interface ContextMenuProps {
  open: boolean
  x: number
  y: number
  items: readonly ContextMenuItem[]
  onOpenChange: (open: boolean) => void
  width?: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function isSeparator(item: ContextMenuItem): item is ContextMenuSeparator {
  return "separator" in item
}

/** 指针坐标锚定的菜单, 视口边缘自动夹取, Esc 与点外关闭 */
export function ContextMenu({ open, x, y, items, onOpenChange, width }: Readonly<ContextMenuProps>): ReactNode {
  const panelRef = useRef<HTMLDivElement>(null)
  const ready = useOverlayHost(open)

  useEffect(() => {
    if (!open)
      return

    const onPointerDown = (event: PointerEvent): void => {
      if (panelRef.current?.contains(event.target as Node) === true)
        return

      onOpenChange(false)
    }

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape")
        onOpenChange(false)
    }

    const onDismiss = (): void => {
      onOpenChange(false)
    }

    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    window.addEventListener("resize", onDismiss)
    window.addEventListener("scroll", onDismiss, true)

    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("resize", onDismiss)
      window.removeEventListener("scroll", onDismiss, true)
    }
  }, [open, onOpenChange])

  useLayoutEffect(() => {
    if (!open || !ready)
      return

    const panel = panelRef.current
    if (panel === null)
      return

    const size = panel.getBoundingClientRect()
    panel.style.left = `${clamp(x, VIEWPORT_MARGIN, window.innerWidth - size.width - VIEWPORT_MARGIN)}px`
    panel.style.top = `${clamp(y, VIEWPORT_MARGIN, window.innerHeight - size.height - VIEWPORT_MARGIN)}px`
  }, [open, ready, x, y])

  if (!open || !ready)
    return null

  const panelStyle: CSSProperties = width === undefined
    ? {}
    : { width, minWidth: width }

  return createPortal(
    <div ref={panelRef} className={styles.panel} style={panelStyle} role="menu">
      {items.map((item) => {
        if (isSeparator(item))
          return <div key={item.id} className={styles.separator} role="separator" />

        return (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            className={cx(styles.item, item.danger === true && styles.danger)}
            disabled={item.disabled}
            onClick={() => {
              item.onSelect?.()
              onOpenChange(false)
            }}
          >
            {item.icon === undefined
              ? null
              : <span className={styles.icon}>{item.icon}</span>}
            <span className={styles.label}>{item.label}</span>
            {item.shortcut === undefined
              ? null
              : <span className={styles.shortcut}>{item.shortcut}</span>}
          </button>
        )
      })}
    </div>,
    document.body,
  )
}
