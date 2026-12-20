import type { ReactNode } from "react"
import type { NotificationView } from "@/stores/workbench"
import { Button, Dialog, Scroll, Text } from "@iotabox/ui"
import styles from "./notification-detail.module.css"

export function NotificationDetail({ notification, onClose }: Readonly<{
  notification: NotificationView | null
  onClose: () => void
}>): ReactNode {
  if (notification === null)
    return null

  return (
    <Dialog
      open
      title={notification.title}
      width={480}
      selectableTitle
      onClose={onClose}
      footer={<Button onClick={onClose}>关闭</Button>}
    >
      {notification.body === undefined
        ? null
        : (
            <Scroll maxHeight={320}>
              <Text tone="muted" className={styles.body} selectable>{notification.body}</Text>
            </Scroll>
          )}
    </Dialog>
  )
}
