import type { ColorName } from "@iotabox/ui"
import type { ReactNode, PointerEvent as ReactPointerEvent } from "react"
import type { TodoItem, TodoList, TodoPatch } from "../lib/model"
import { Icon } from "@iotabox/icons"
import { Badge, Box, Button, Checkbox, cx, Dialog, Field, Flex, IconButton, Input, Select, Text, TextArea } from "@iotabox/ui"
import { useState } from "react"
import { DateInput } from "./date-input"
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
  dragging: boolean
  onPatch: (patch: TodoPatch) => void
  onToggle: (done: boolean) => void
  onRemove: () => void
  onDragStart: (event: ReactPointerEvent<HTMLElement>) => void
}

export function ItemRow({ item, lists, today, dragging, onPatch, onToggle, onRemove, onDragStart }: Readonly<ItemRowProps>): ReactNode {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(item.title)
  const [listId, setListId] = useState(item.listId)
  const [due, setDue] = useState(item.due ?? "")
  const [time, setTime] = useState(item.time ?? "")
  const [note, setNote] = useState(item.note)

  const listOptions = lists.map(entry => ({
    value: entry.id,
    label: entry.name,
  }))

  const openEdit = (): void => {
    setTitle(item.title)
    setListId(item.listId)
    setDue(item.due ?? "")
    setTime(item.time ?? "")
    setNote(item.note)
    setEditing(true)
  }

  const cancelEdit = (): void => {
    setEditing(false)
  }

  const saveEdit = (): void => {
    if (title.trim() === "")
      return
    onPatch({
      title,
      listId,
      due: due === ""
        ? null
        : due,
      time: due === "" || time === ""
        ? null
        : time,
      note,
    })
    setEditing(false)
  }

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
      className={cx(styles.row, styles.viewRow, item.star && styles.starred, dragging && styles.dragging)}
      data-item-id={item.id}
    >
      <button
        className={styles.handle}
        type="button"
        aria-label="拖动排序"
        title="拖动排序"
        onPointerDown={onDragStart}
      >
        <Icon name="action.grip" />
      </button>

      <Checkbox checked={item.done} onChange={onToggle} />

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

      <IconButton className={styles.editButton} label="编辑" size="sm" onClick={openEdit}>
        <Icon name="action.pencil" />
      </IconButton>

      <IconButton className={styles.remove} label="删除" size="sm" onClick={onRemove}>
        <Icon name="action.trash" />
      </IconButton>

      <Dialog
        open={editing}
        title="编辑待办"
        width={420}
        onClose={cancelEdit}
        footer={(
          <Flex justify="end" gap={2}>
            <Button variant="ghost" onClick={cancelEdit}>取消</Button>
            <Button color="primary" disabled={title.trim() === ""} onClick={saveEdit}>保存</Button>
          </Flex>
        )}
      >
        <Flex direction="column" gap={3}>
          <Field label="标题">
            <Input
              value={title}
              autoFocus
              placeholder="标题"
              onChange={setTitle}
              onKeyDown={(key) => {
                if (key === "Enter")
                  saveEdit()
              }}
            />
          </Field>
          <Field label="清单">
            <Select value={listId} options={listOptions} placeholder="清单" onChange={setListId} />
          </Field>
          <Flex gap={2}>
            <Box grow>
              <Field label="到期日">
                <DateInput value={due} label="到期日" onChange={setDue} />
              </Field>
            </Box>
            <Box grow>
              <Field label="时间">
                <DateInput kind="time" value={time} label="到期时间" onChange={setTime} />
              </Field>
            </Box>
          </Flex>
          <Field label="备注">
            <TextArea value={note} rows={3} placeholder="备注" onChange={setNote} />
          </Field>
        </Flex>
      </Dialog>
    </li>
  )
}
