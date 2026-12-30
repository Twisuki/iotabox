import type { ReactNode, RefObject } from "react"
import { useId, useLayoutEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { cx } from "../lib/cx"
import { useOverlayHost } from "../lib/overlay"
import { useTooltip } from "../lib/tooltip"
import styles from "./tooltip.module.css"

const VIEWPORT_MARGIN = 8
const ANCHOR_GAP = 6

export interface TooltipPanelProps<T extends HTMLElement = HTMLElement> {
  open: boolean
  anchorRef: RefObject<T | null>
  content: ReactNode
  id?: string
}

/** 提示浮层本体, 供自行管理触发事件的组件复用 */
export function TooltipPanel<T extends HTMLElement = HTMLElement>({ open, anchorRef, content, id }: Readonly<TooltipPanelProps<T>>): ReactNode {
  const panelRef = useRef<HTMLDivElement>(null)
  const ready = useOverlayHost(open)
  const visible = open && ready

  useLayoutEffect(() => {
    if (!visible)
      return

    const anchor = anchorRef.current
    const panel = panelRef.current
    if (anchor === null || panel === null)
      return

    const place = (): void => {
      const rect = anchor.getBoundingClientRect()
      const size = panel.getBoundingClientRect()
      const above = rect.top - size.height - ANCHOR_GAP
      const top = above >= VIEWPORT_MARGIN
        ? above
        : rect.bottom + ANCHOR_GAP
      const left = Math.min(
        Math.max(rect.left + rect.width / 2 - size.width / 2, VIEWPORT_MARGIN),
        window.innerWidth - size.width - VIEWPORT_MARGIN,
      )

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
  }, [visible, anchorRef])

  if (!visible)
    return null

  return createPortal(
    <div ref={panelRef} className={styles.panel} id={id} role="tooltip">
      {content}
    </div>,
    document.body,
  )
}

export interface TooltipProps {
  content: ReactNode
  className?: string
  children: ReactNode
}

/** 包裹单个元素, 悬停或聚焦时展示提示浮层 */
export function Tooltip({ content, className, children }: Readonly<TooltipProps>): ReactNode {
  const { open, anchorRef, triggerProps } = useTooltip<HTMLSpanElement>()
  const id = useId()

  return (
    <>
      <span
        ref={anchorRef}
        className={cx(styles.trigger, className)}
        aria-describedby={open
          ? id
          : undefined}
        {...triggerProps}
      >
        {children}
      </span>
      <TooltipPanel open={open} anchorRef={anchorRef} content={content} id={id} />
    </>
  )
}
