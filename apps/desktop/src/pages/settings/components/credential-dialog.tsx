import type { ReactNode } from "react"
import { Button, Dialog, Field, Flex, Input, Text } from "@iotabox/ui"
import { useState } from "react"

export function CredentialDialog({ open, onClose, onSave }: Readonly<{
  open: boolean
  onClose: () => void
  onSave: (provider: string, key: string) => void
}>): ReactNode {
  const [provider, setProvider] = useState("")
  const [secret, setSecret] = useState("")

  const close = (): void => {
    setProvider("")
    setSecret("")
    onClose()
  }

  return (
    <Dialog
      open={open}
      title="添加凭据"
      width={420}
      onClose={close}
      footer={(
        <>
          <Button onClick={close}>取消</Button>
          <Button
            color="primary"
            disabled={provider.trim() === "" || secret.trim() === ""}
            onClick={() => {
              onSave(provider, secret)
              setProvider("")
              setSecret("")
            }}
          >
            保存
          </Button>
        </>
      )}
    >
      <Flex direction="column" gap={3}>
        <Field label="Provider">
          <Input
            value={provider}
            mono
            placeholder="例如 anthropic, openai, openrouter"
            onChange={setProvider}
          />
        </Field>
        <Field label="API Key">
          <Input
            value={secret}
            mono
            placeholder="sk-..."
            onChange={setSecret}
          />
        </Field>
        <Text size="sm" tone="muted">
          写入 pi 的 auth.json. 自定义端点请先在 pi 的 models.json 里声明 provider.
        </Text>
      </Flex>
    </Dialog>
  )
}
