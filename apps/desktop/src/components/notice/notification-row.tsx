import type { ReactNode } from "react"
import type { NotificationView } from "@/stores/workbench"
import { Icon } from "@iotabox/icons"
import { colorClass, cx, IconButton, Text } from "@iotabox/ui"
import { levelColor } from "@/runtime/status"
import styles from "./notification-row.module.css"

const LEVEL_LABEL = {
  info: "提示",
  success: "成功",
  warn: "警告",
  error: "错误",
} as const

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function formatTime(value: number): string {
  const date = new Date(value)
  const now = new Date()
  const sameDay = date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate()
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  return sameDay
    ? time
    : `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${time}`
}

export function NotificationRow({ item, onRead, onDelete }: Readonly<{
  item: NotificationView
  onRead: () => void
  onDelete: () => void
}>): ReactNode {
  return (
    <li className={cx(styles.row, item.read
      ? styles.read
      : styles.unread)}
    >
      <span className={styles.unreadDot} aria-hidden="true" />

      <div
        className={cx(styles.content, !item.read && styles.clickable)}
        onClick={() => {
          if (!item.read)
            onRead()
        }}
      >
        <div className={styles.head}>
          <span className={cx(styles.level, colorClass[levelColor[item.level]])} />
          <Text strong selectable className={styles.title}>{item.title}</Text>
          <Text size="sm" tone="dimmed" className={styles.time}>{formatTime(item.createdAt)}</Text>
        </div>
        <div className={styles.meta}>
          <Text size="sm" tone="muted">{LEVEL_LABEL[item.level]}</Text>
          <Text size="sm" tone="muted">{item.read ? "已读" : "未读"}</Text>
        </div>
        {item.body === undefined
          ? null
          : <Text size="sm" tone="muted" selectable className={styles.body}>{item.body}</Text>}
      </div>

      <IconButton label="删除通知" size="sm" className={styles.delete} onClick={onDelete}>
        <Icon name="action.trash" />
      </IconButton>
    </li>
  )
}
