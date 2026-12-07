import type { ReactNode } from "react"
import { cx, Popover, Text } from "@iotabox/ui"
import { IconBell, IconChevronDown, IconX } from "@tabler/icons-react"
import { useState } from "react"
import iconStyles from "@/components/common/icon-button.module.css"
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
          <IconBell className={styles.bell} />
          {latest === undefined
            ? null
            : <span className={cx(styles.dot, levelClass[latest.level])} />}
          <Text
            variant="caption"
            tone={latest === undefined
              ? "muted"
              : "default"}
            truncate
          >
            {latest?.title ?? "暂无通知"}
          </Text>
          <IconChevronDown className={styles.chevron} />
        </div>
      )}
    >
      <div className={styles.list}>
        {notifications.length === 0
          ? <Text variant="caption" tone="muted">暂无通知</Text>
          : notifications.map(item => (
              <div key={item.id} className={styles.item}>
                <span className={cx(styles.itemDot, levelClass[item.level])} />
                <span className={styles.body}>
                  <Text variant="body" truncate>{item.title}</Text>
                  {item.body === undefined
                    ? null
                    : <Text variant="caption" tone="muted">{item.body}</Text>}
                </span>
                <button
                  className={cx(iconStyles.iconButton, styles.remove)}
                  type="button"
                  aria-label="删除通知"
                  onClick={() => dismiss(item.id)}
                >
                  <IconX />
                </button>
              </div>
            ))}
      </div>
    </Popover>
  )
}
