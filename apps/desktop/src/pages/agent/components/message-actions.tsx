import type { ReactNode } from "react"
import { Icon } from "@iotabox/icons"
import { IconButton, TextArea } from "@iotabox/ui"
import { useEffect, useState } from "react"
import styles from "../agent.module.css"

function CopyButton({ text }: Readonly<{ text: string }>): ReactNode {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied)
      return
    const timer = setTimeout(setCopied, 1500, false)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    <IconButton
      size="sm"
      label={copied ? "已复制" : "复制"}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => setCopied(true), () => undefined)
      }}
    >
      <Icon name={copied ? "action.check" : "action.copy"} />
    </IconButton>
  )
}

export function MessageActions({ role, text, userIndex, pending, busy, last, onRegenerate, onEdit, onFork }: Readonly<{
  role: "user" | "assistant"
  text: string
  userIndex: number
  pending: boolean
  busy: boolean
  last?: boolean
  onRegenerate: (userIndex: number) => void
  onEdit: (userIndex: number, text: string) => void
  onFork: (userIndex: number) => void
}>): ReactNode {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(text)
  const blocked = pending || userIndex < 0

  if (role === "assistant") {
    const showRegenerate = last === true && !busy && userIndex >= 0
    if (text === "" && !showRegenerate)
      return null

    return (
      <div className={styles.actions}>
        {text === ""
          ? null
          : <CopyButton text={text} />}
        {showRegenerate
          ? (
              <IconButton
                size="sm"
                label="重新生成"
                disabled={blocked}
                onClick={() => onRegenerate(userIndex)}
              >
                <Icon name="nav.refresh" />
              </IconButton>
            )
          : null}
        {text === ""
          ? null
          : (
              <IconButton
                size="sm"
                label="从这里分叉"
                disabled={blocked}
                onClick={() => onFork(userIndex)}
              >
                <Icon name="plugin.git-branch" />
              </IconButton>
            )}
      </div>
    )
  }

  if (text === "")
    return null

  if (!editing) {
    return (
      <div className={styles.actions}>
        <CopyButton text={text} />
        <IconButton
          size="sm"
          label="修改后重发"
          disabled={blocked}
          onClick={() => {
            setDraft(text)
            setEditing(true)
          }}
        >
          <Icon name="action.pencil" />
        </IconButton>
      </div>
    )
  }

  return (
    <div className={styles.editBox}>
      <TextArea rows={3} value={draft} onChange={setDraft} />
      <div className={styles.actions}>
        <IconButton size="sm" label="取消" onClick={() => setEditing(false)}>
          <Icon name="action.close" />
        </IconButton>
        <IconButton
          size="sm"
          label="发送修改"
          variant="solid"
          color="primary"
          disabled={draft.trim() === ""}
          onClick={() => {
            setEditing(false)
            onEdit(userIndex, draft.trim())
          }}
        >
          <Icon name="action.check" />
        </IconButton>
      </div>
    </div>
  )
}
