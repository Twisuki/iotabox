import type { ReactNode } from "react"
import type { ListColor } from "../lib/model"
import { Button, Dialog, Flex, Input, Text } from "@iotabox/ui"
import { useState } from "react"
import { ColorPicker } from "./list-color"

export interface ListDialogProps {
  open: boolean
  title: string
  initialName: string
  initialColor: ListColor | null
  confirmText: string
  nameDisabled?: boolean
  onCancel: () => void
  onConfirm: (name: string, color: ListColor | null) => void
}

export function ListDialog({ open, title, initialName, initialColor, confirmText, nameDisabled, onCancel, onConfirm }: Readonly<ListDialogProps>): ReactNode {
  const [name, setName] = useState(initialName)
  const [color, setColor] = useState<ListColor | null>(initialColor)

  const submit = (): void => {
    if (name.trim() === "")
      return
    onConfirm(name, color)
  }

  return (
    <Dialog
      open={open}
      title={title}
      onClose={onCancel}
      footer={(
        <Flex justify="end" gap={2}>
          <Button variant="ghost" onClick={onCancel}>取消</Button>
          <Button color="primary" disabled={name.trim() === ""} onClick={submit}>{confirmText}</Button>
        </Flex>
      )}
    >
      <Flex direction="column" gap={3}>
        <Input
          value={name}
          autoFocus
          placeholder="清单名称"
          disabled={nameDisabled}
          onChange={setName}
          onKeyDown={(key) => {
            if (key === "Enter")
              submit()
          }}
        />
        <Flex direction="column" gap={2}>
          <Text size="sm" tone="muted">颜色</Text>
          <ColorPicker value={color} onChange={setColor} />
        </Flex>
      </Flex>
    </Dialog>
  )
}
