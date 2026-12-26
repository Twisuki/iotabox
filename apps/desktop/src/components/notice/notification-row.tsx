import type { ReactNode } from "react"
import type { NotificationView } from "@/stores/workbench"
import { Icon } from "@iotabox/icons"
import { colorClass, cx, IconButton, Text } from "@iotabox/ui"
import { useEffect, useRef, useState } from "react"
import { levelColor } from "@/runtime/status"
import styles from "./notification-row.module.css"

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
  const [expanded, setExpanded] = useState(false)
  const [overflow, setOverflow] = useState(false)
  const bodyRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (expanded)
      return

    const node = bodyRef.current
    if (node === null)
      return

    const check = (): void => {
      setOverflow(node.scrollHeight > node.clientHeight + 1)
    }

    check()
    const observer = new ResizeObserver(check)
    observer.observe(node)
    return () => {
      observer.disconnect()
    }
  }, [expanded, item.body])

  return (
    <li
      className={cx(styles.row, !item.read && styles.unread)}
      onClick={() => {
        if (!item.read)
          onRead()
      }}
    >
      <div className={styles.head}>
        <span className={cx(styles.level, colorClass[levelColor[item.level]])} />
        <Text strong selectable className={styles.title}>{item.title}</Text>
        <Text size="sm" tone="dimmed" className={styles.time}>{formatTime(item.createdAt)}</Text>
        <span onClick={event => event.stopPropagation()}>
          <IconButton label="删除通知" size="sm" className={styles.action} onClick={onDelete}>
            <Icon name="action.close" />
          </IconButton>
        </span>
      </div>

      {item.body === undefined
        ? null
        : (
            <div className={styles.bodyWrap}>
              <span ref={bodyRef} className={cx(styles.body, !expanded && styles.clamped)}>
                {item.body}
              </span>
              {overflow
                ? (
                    <button
                      className={styles.expand}
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation()
                        setExpanded(value => !value)
                      }}
                    >
                      {expanded ? "收起" : "展开"}
                    </button>
                  )
                : null}
            </div>
          )}
    </li>
  )
}
