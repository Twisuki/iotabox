import type { ReactNode } from "react"
import type { NotificationView } from "@/stores/workbench"
import { Icon } from "@iotabox/icons"
import { colorClass, cx, Empty, IconButton, List, ListItem, Popover } from "@iotabox/ui"
import { useState } from "react"
import { NotificationDetail } from "@/components/modal/notification-detail"
import { useWorkbench } from "@/hooks/workbench"
import { levelColor } from "@/runtime/status"
import styles from "./notification-center.module.css"

export function NotificationCenter(): ReactNode {
  const { notifications, dismiss, notificationsOpen, setNotificationsOpen, unread } = useWorkbench()
  const [detail, setDetail] = useState<NotificationView | null>(null)

  return (
    <>
      <Popover
        open={notificationsOpen}
        onOpenChange={setNotificationsOpen}
        align="end"
        width={380}
        trigger={(
          <button className={styles.trigger} type="button" aria-label="通知">
            <span className={styles.iconWrap}>
              <Icon name="shell.notifications" className={styles.icon} />
              {unread > 0
                ? <span className={styles.dot} />
                : null}
            </span>
          </button>
        )}
      >
        {notifications.length === 0
          ? <Empty title="暂无通知" />
          : (
              <List>
                {notifications.map(item => (
                  <ListItem
                    key={item.id}
                    revealActions
                    tooltip={item.body === undefined
                      ? item.title
                      : `${item.title}
${item.body}`}
                    icon={<span className={cx(styles.itemDot, colorClass[levelColor[item.level]])} />}
                    title={item.title}
                    description={item.body}
                    selectable
                    onClick={() => setDetail(item)}
                    actions={(
                      <IconButton label="删除通知" size="sm" onClick={() => dismiss(item.id)}>
                        <Icon name="action.close" />
                      </IconButton>
                    )}
                  />
                ))}
              </List>
            )}
      </Popover>
      <NotificationDetail notification={detail} onClose={() => setDetail(null)} />
    </>
  )
}
