import type { ReactNode } from "react"
import type { AgentUiRequest } from "@/stores/agent"
import { Button, Dialog, Flex, Input, TextArea } from "@iotabox/ui"
import { useState } from "react"

export function UiRequestDialog({ request, onAnswer, onCancel }: Readonly<{
  request: AgentUiRequest | null
  onAnswer: (id: string, body: Record<string, unknown>) => void
  onCancel: (id: string) => void
}>): ReactNode {
  const [value, setValue] = useState("")

  if (request === null)
    return null

  const close = (): void => onCancel(request.id)
  const title = request.title ?? request.method

  if (request.method === "confirm") {
    return (
      <Dialog
        open
        overlayClose={false}
        title={title}
        description={request.message}
        onClose={close}
        footer={(
          <Flex gap={2} justify="end">
            <Button variant="ghost" onClick={() => onAnswer(request.id, { confirmed: false })}>取消</Button>
            <Button onClick={() => onAnswer(request.id, { confirmed: true })}>确认</Button>
          </Flex>
        )}
      />
    )
  }

  if (request.method === "select") {
    const options = request.options ?? []
    return (
      <Dialog
        open
        overlayClose={false}
        title={title}
        description={request.message}
        onClose={close}
        footer={<Button variant="ghost" onClick={close}>取消</Button>}
      >
        <Flex direction="column" gap={2}>
          {options.map(option => (
            <Button key={option} variant="soft" onClick={() => onAnswer(request.id, { value: option })}>
              {option}
            </Button>
          ))}
        </Flex>
      </Dialog>
    )
  }

  if (request.method === "editor") {
    return (
      <Dialog
        open
        overlayClose={false}
        title={title}
        width={560}
        onClose={close}
        footer={(
          <Flex gap={2} justify="end">
            <Button variant="ghost" onClick={close}>取消</Button>
            <Button onClick={() => onAnswer(request.id, { value })}>确定</Button>
          </Flex>
        )}
      >
        <TextArea rows={10} mono value={value} placeholder={request.prefill} onChange={setValue} />
      </Dialog>
    )
  }

  return (
    <Dialog
      open
      title={title}
      description={request.message}
      onClose={close}
      footer={(
        <Flex gap={2} justify="end">
          <Button variant="ghost" onClick={close}>取消</Button>
          <Button onClick={() => onAnswer(request.id, { value })}>确定</Button>
        </Flex>
      )}
    >
      <Input value={value} placeholder={request.placeholder} onChange={setValue} autoFocus />
    </Dialog>
  )
}
