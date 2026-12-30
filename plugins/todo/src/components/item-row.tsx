import type { ColorName } from "@iotabox/ui"
import type { ReactNode } from "react"
import type { TodoItem, TodoList, TodoPatch } from "../lib/model"
import { Icon } from "@iotabox/icons"
import { Badge, Checkbox, cx, IconButton, Text } from "@iotabox/ui"
import { useState } from "react"
import { CSS, useSortable } from "../lib/dnd"
import { ItemDialog } from "./item-dialog"
import styles from "./item-row.module.css"
import { ColorDot } from "./list-color"

interface StatusView {
  label: string
  color: ColorName
}

function statusOf(item: TodoItem, today: string): StatusView {
  if (item.done)
    return { label: "已完成", color: "green" }
  if (item.due === null)
    return { label: "无日期", color: "neutral" }
  if (item.due < today)
    return { label: "逾期", color: "red" }
  if (item.due === today)
    return { label: "今天", color: "orange" }
  return { label: "即将", color: "blue" }
}

export interface ItemRowProps {
  item: TodoItem
  lists: readonly TodoList[]
  today: string
  onPatch: (patch: TodoPatch) => void
  onToggle: (done: boolean) => void
  onRemove: () => void
}

export function ItemRow({ item, lists, today, onPatch, onToggle, onRemove }: Readonly<ItemRowProps>): ReactNode {
  const [editing, setEditing] = useState(false)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    data: { done: item.done },
  })

  const overdue = item.due !== null && !item.done && item.due < today
  const dueTime = item.time === null
    ? ""
    : ` ${item.time}`
  const dueLabel = item.due === null
    ? null
    : `${item.due.slice(5)}${dueTime}`
  const status = statusOf(item, today)
  const list = lists.find(entry => entry.id === item.listId)

  return (
    <li
      ref={setNodeRef}
      className={cx(styles.row, styles.viewRow, item.star && styles.starred, isDragging && styles.dragging)}
      data-item-id={item.id}
      style={{
        transform: CSS.Translate.toString(transform),
        transition,
      }}
    >
      <button
        ref={setActivatorNodeRef}
        className={styles.handle}
        type="button"
        aria-label="拖动排序"
        title="拖动排序"
        {...attributes}
        {...listeners}
        onClick={event => event.stopPropagation()}
      >
        <Icon name="action.grip" />
      </button>

      <Checkbox checked={item.done} onChange={onToggle} />

      <button
        className={styles.main}
        type="button"
        onClick={() => setEditing(true)}
      >
        <span className={styles.titleWrap}>
          <Text truncate className={cx(styles.title, item.done && styles.doneTitle)}>{item.title}</Text>
        </span>

        <Text
          size="sm"
          tone="muted"
          color={overdue
            ? "red"
            : undefined}
          className={styles.due}
        >
          {dueLabel ?? ""}
        </Text>

        <Badge className={styles.status} color={status.color}>{status.label}</Badge>

        <span className={styles.listTag}>
          <ColorDot color={list?.color ?? null} />
          <Text size="sm" tone="muted" truncate>{list?.name ?? ""}</Text>
        </span>
      </button>

      <IconButton
        className={cx(styles.starButton, item.star && styles.starActive)}
        label="星标"
        size="sm"
        color={item.star
          ? "yellow"
          : "neutral"}
        onClick={() => onPatch({ star: !item.star })}
      >
        <Icon name="action.star" />
      </IconButton>

      {editing
        ? (
            <ItemDialog
              title="编辑待办"
              initial={{
                title: item.title,
                listId: item.listId,
                due: item.due,
                time: item.time,
                note: item.note,
              }}
              lists={lists}
              confirmText="保存"
              onCancel={() => setEditing(false)}
              onConfirm={(draft) => {
                onPatch(draft)
                setEditing(false)
              }}
              onRemove={() => {
                setEditing(false)
                onRemove()
              }}
            />
          )
        : null}
    </li>
  )
}
