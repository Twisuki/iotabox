import type { ReactNode } from "react"
import { useEffect, useId, useRef } from "react"
import { cx } from "../lib/cx"
import { useOverlayHost } from "../lib/overlay"
import styles from "./dialog.module.css"
import { Heading } from "./heading"
import { LayerContext } from "./popover"
import { Scroll } from "./scroll"
import { Text } from "./text"

export interface DialogProps {
  open: boolean
  title: ReactNode
  description?: ReactNode
  footer?: ReactNode
  width?: number
  /** 放行标题文本的选中, 用于需要复制的通知 */
  selectableTitle?: boolean
  onClose?: () => void
  overlayClose?: boolean
  className?: string
  children?: ReactNode
}

export function Dialog({ open, title, description, footer, width = 360, selectableTitle, onClose, overlayClose = true, className, children }: Readonly<DialogProps>): ReactNode {
  const titleId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const ready = useOverlayHost(open)

  useEffect(() => {
    if (open && ready)
      panelRef.current?.focus()
  }, [open, ready])

  useEffect(() => {
    if (!open || onClose === undefined)
      return

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape")
        onClose()
    }

    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open, onClose])

  if (!open || !ready)
    return null

  const hasBody = children !== undefined && children !== null
  const hasFooter = footer !== undefined

  return (
    <LayerContext value={1}>
      <div
        className={styles.overlay}
        onPointerDown={(event) => {
          if (overlayClose && event.target === event.currentTarget)
            onClose?.()
        }}
      >
        <div
          ref={panelRef}
          className={cx(styles.dialog, className)}
          style={{ width: `${width}px` }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
        >
          <div className={cx(styles.head, !hasBody && !hasFooter && styles.headSolo)}>
            <div className={styles.header} id={titleId}>
              <Heading level={3} selectable={selectableTitle}>{title}</Heading>
            </div>
            {description === undefined
              ? null
              : <Text tone="muted">{description}</Text>}
          </div>
          {hasBody
            ? (
                <Scroll grow className={cx(styles.body, !hasFooter && styles.bodySolo)}>
                  {children}
                </Scroll>
              )
            : null}
          {hasFooter
            ? <div className={cx(styles.footer, !hasBody && styles.footerSolo)}>{footer}</div>
            : null}
        </div>
      </div>
    </LayerContext>
  )
}
