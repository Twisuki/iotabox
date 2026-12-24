import type { ReactNode } from "react"
import type { TodoList } from "../lib/model"
import { Box, Button, Dialog, Field, Flex, Input, Select, TextArea } from "@iotabox/ui"
import { useState } from "react"
import { createPortal } from "react-dom"
import { DateInput } from "./date-input"
import styles from "./item-dialog.module.css"

export interface ItemDraft {
  title: string
  listId: string
  due: string | null
  time: string | null
  note: string
}

export interface ItemDialogProps {
  title: string
  initial: ItemDraft
  lists: readonly TodoList[]
  confirmText: string
  onCancel: () => void
  onConfirm: (draft: ItemDraft) => void
  onRemove?: () => void
}

export function ItemDialog({ title, initial, lists, confirmText, onCancel, onConfirm, onRemove }: Readonly<ItemDialogProps>): ReactNode {
  const [draftTitle, setDraftTitle] = useState(initial.title)
  const [listId, setListId] = useState(initial.listId)
  const [due, setDue] = useState(initial.due ?? "")
  const [time, setTime] = useState(initial.time ?? "")
  const [note, setNote] = useState(initial.note)

  const listOptions = lists.map(entry => ({
    value: entry.id,
    label: entry.name,
  }))

  const submit = (): void => {
    if (draftTitle.trim() === "")
      return
    onConfirm({
      title: draftTitle,
      listId,
      due: due === ""
        ? null
        : due,
      time: due === "" || time === ""
        ? null
        : time,
      note,
    })
  }

  return createPortal(
    <Dialog
      open
      title={title}
      width={420}
      onClose={onCancel}
      footer={(
        <>
          {onRemove === undefined
            ? null
            : <Button variant="ghost" color="red" className={styles.remove} onClick={onRemove}>删除</Button>}
          <Button variant="ghost" onClick={onCancel}>取消</Button>
          <Button color="primary" disabled={draftTitle.trim() === ""} onClick={submit}>{confirmText}</Button>
        </>
      )}
    >
      <Flex direction="column" gap={3}>
        <Field label="标题">
          <Input
            value={draftTitle}
            autoFocus
            placeholder="标题"
            onChange={setDraftTitle}
            onKeyDown={(key) => {
              if (key === "Enter")
                submit()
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
    </Dialog>,
    document.body,
  )
}
