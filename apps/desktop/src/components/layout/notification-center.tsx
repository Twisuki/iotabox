import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { useCallback } from "react"
import { NotificationDrawer } from "@/components/notice/notification-drawer"
import { useWorkbench } from "@/hooks/workbench"
import styles from "./notification-center.module.css"

export function NotificationCenter(): ReactNode {
  const { unread, notificationsOpen, setNotificationsOpen } = useWorkbench()
  const close = useCallback(() => {
    setNotificationsOpen(false)
  }, [setNotificationsOpen])

  return (
    <>
      <button className={styles.trigger} type="button" aria-label="通知" onClick={() => setNotificationsOpen(true)}>
        <span className={styles.iconWrap}>
          <Icon name="shell.notifications" className={styles.icon} />
          {unread > 0
            ? <span className={styles.dot} />
            : null}
        </span>
      </button>
      <NotificationDrawer open={notificationsOpen} onClose={close} />
    </>
  )
}
