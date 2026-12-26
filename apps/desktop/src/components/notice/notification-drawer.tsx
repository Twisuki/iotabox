import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, Empty, Flex, IconButton, Scroll, Text } from "@iotabox/ui"
import { useEffect, useRef } from "react"
import { useWorkbench } from "@/hooks/workbench"
import styles from "./notification-drawer.module.css"
import { NotificationRow } from "./notification-row"

export function NotificationDrawer({ open, onClose }: Readonly<{
  open: boolean
  onClose: () => void
}>): ReactNode {
  const { notifications, unread, markRead, markAllRead, dismiss, clearNotifications } = useWorkbench()
  const panelRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!open)
      return

    const previous = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null
    panelRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape")
        onClose()
    }

    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("keydown", onKeyDown)
      previous?.focus()
    }
  }, [open, onClose])

  return (
    <div className={cx(styles.root, open && styles.open)}>
      <div className={styles.overlay} onClick={onClose} />

      <aside
        ref={panelRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-label="通知"
        tabIndex={-1}
      >
        <header className={styles.header}>
          <Text strong>通知</Text>
          <Flex align="center" gap={1}>
            <IconButton label="全部已读" size="sm" disabled={unread === 0} onClick={markAllRead}>
              <Icon name="action.check" />
            </IconButton>
            <IconButton label="清空通知" size="sm" disabled={notifications.length === 0} onClick={clearNotifications}>
              <Icon name="action.trash" />
            </IconButton>
            <IconButton label="关闭通知" size="sm" onClick={onClose}>
              <Icon name="action.close" />
            </IconButton>
          </Flex>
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
