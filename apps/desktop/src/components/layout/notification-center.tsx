import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { colorClass, cx, Empty, IconButton, List, ListItem, Popover, Text } from "@iotabox/ui"
import { useWorkbench } from "@/hooks/workbench"
import { levelColor } from "@/runtime/status"
import styles from "./notification-center.module.css"

export function NotificationCenter(): ReactNode {
  const { notifications, dismiss, notificationsOpen, setNotificationsOpen, unread } = useWorkbench()
  const latest = notifications.at(0)

  return (
    <Popover
      open={notificationsOpen}
      onOpenChange={setNotificationsOpen}
      align="start"
      width={380}
      trigger={(
        <div className={styles.summary}>
          <span className={styles.bellWrap}>
            <Icon name="shell.notifications" className={styles.bell} />
            {unread > 0
              ? (
                  <span className={styles.count}>
                    {unread > 9
                      ? "9+"
                      : unread}
                  </span>
                )
              : null}
          </span>
          {latest === undefined
            ? null
            : <span className={cx(styles.dot, colorClass[levelColor[latest.level]])} />}
          <Text
            size="sm"
            tone={latest === undefined
              ? "muted"
              : "default"}
            truncate
          >
            {latest?.title ?? "暂无通知"}
          </Text>
          <Icon name="nav.chevron-down" className={styles.chevron} />
        </div>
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
                  icon={<span className={cx(styles.dot, colorClass[levelColor[item.level]])} />}
                  title={item.title}
                  description={item.body}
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
  )
}
