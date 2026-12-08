import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { cx, Empty, IconButton, List, ListItem, Popover, Text } from "@iotabox/ui"
import { useState } from "react"
import { useWorkbench } from "@/hooks/workbench"
import styles from "./notification-center.module.css"

const levelClass: Record<string, string | undefined> = {
  info: styles.info,
  success: styles.success,
  warn: styles.warn,
  error: styles.error,
}

export function NotificationCenter(): ReactNode {
  const { notifications, dismiss } = useWorkbench()
  const [open, setOpen] = useState(false)
  const latest = notifications.at(0)

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="start"
      width={380}
      trigger={(
        <div className={styles.summary}>
          <Icon name="shell.notifications" className={styles.bell} />
          {latest === undefined
            ? null
            : <span className={cx(styles.dot, levelClass[latest.level])} />}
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
                  icon={<span className={cx(styles.dot, levelClass[item.level])} />}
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
