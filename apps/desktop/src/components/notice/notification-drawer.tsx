import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, Empty, IconButton, Scroll } from "@iotabox/ui"
import { useCallback, useEffect, useRef, useState } from "react"
import { useWorkbench } from "@/hooks/workbench"
import styles from "./notification-drawer.module.css"
import { NotificationRow } from "./notification-row"

export function NotificationDrawer({ open, onClose }: Readonly<{
  open: boolean
  onClose: () => void
}>): ReactNode {
  const { notifications, markRead, markAllRead, dismiss, clearNotifications } = useWorkbench()
  const [menuOpen, setMenuOpen] = useState(false)
  const panelRef = useRef<HTMLElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const close = useCallback(() => {
    setMenuOpen(false)
    onClose()
  }, [onClose])

  useEffect(() => {
    if (!open)
      return

    const previous = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    panelRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape")
        return
      if (menuOpen)
        setMenuOpen(false)
      else
        close()
    }

    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      previous?.focus()
    }
  }, [open, close, menuOpen])

  useEffect(() => {
    if (!menuOpen)
      return

    const onPointerDown = (event: PointerEvent): void => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target) === true)
        return
      setMenuOpen(false)
    }

    document.addEventListener("pointerdown", onPointerDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
    }
  }, [menuOpen])

  return (
    <div className={cx(styles.root, open && styles.open)}>
      <div className={styles.overlay} onClick={close} />

      <aside
        ref={panelRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="通知"
        tabIndex={-1}
      >
        <header className={styles.header}>
          <div className={styles.menuWrap} ref={menuRef}>
            <IconButton label="通知操作" size="sm" onClick={() => setMenuOpen(value => !value)}>
              <Icon name="action.dots" />
            </IconButton>
            {menuOpen
              ? (
                  <div className={styles.menu} role="menu">
                    <button
                      className={styles.menuItem}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        markAllRead()
                      }}
                    >
                      全部已读
                    </button>
                    <button
                      className={cx(styles.menuItem, styles.danger)}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        clearNotifications()
                      }}
                    >
                      全部删除
                    </button>
                  </div>
                )
              : null}
          </div>
          <IconButton label="关闭通知" size="sm" onClick={close}>
            <Icon name="action.close" />
          </IconButton>
        </header>

        {notifications.length === 0
          ? (
              <div className={styles.empty}>
                <Empty title="暂无通知" />
              </div>
            )
          : (
              <Scroll grow className={styles.list}>
                <ul className={styles.rows}>
                  {notifications.map(item => (
                    <NotificationRow
                      key={item.id}
                      item={item}
                      onRead={() => markRead(item.id)}
                      onDelete={() => dismiss(item.id)}
                    />
                  ))}
                </ul>
              </Scroll>
            )}
      </aside>
    </div>
  )
}
