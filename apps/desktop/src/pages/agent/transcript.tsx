import type { ReactNode } from "react"
import type { ChatItem, ChatMessage, ChatPart, ToolPart } from "@/runtime/agent/chat"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, TextArea } from "@iotabox/ui"
import { useEffect, useRef, useState } from "react"
import { useAgentStore } from "@/stores/agent"
import styles from "./agent.module.css"
import { Markdown } from "./markdown"

const NOTICE_CLASS = {
  info: styles.notice,
  warn: cx(styles.notice, styles.noticeWarn),
  error: cx(styles.notice, styles.noticeError),
}

const TOOL_PHASE = {
  streaming: "生成中",
  running: "执行中",
  done: "已完成",
}

function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
}

function Caret({ open }: Readonly<{ open: boolean }>): ReactNode {
  return (
    <span className={cx(styles.caret, open && styles.caretOpen)} aria-hidden="true">
      <Icon name="nav.chevron-right" />
    </span>
  )
}

function ThinkingBlock({ text }: Readonly<{ text: string }>): ReactNode {
  const expandDefault = useAgentStore(state => state.expandThinking)
  const [override, setOverride] = useState<boolean | null>(null)
  const open = override ?? expandDefault

  return (
    <div className={styles.collapsible}>
      <button type="button" className={styles.collapsibleHeader} onClick={() => setOverride(!open)}>
        <Caret open={open} />
        <span>思考</span>
      </button>
      {open
        ? <Markdown text={text} />
        : null}
    </div>
  )
}

function ToolBlock({ part }: Readonly<{ part: ToolPart }>): ReactNode {
  const expandDefault = useAgentStore(state => state.expandTools)
  const [override, setOverride] = useState<boolean | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const open = override ?? (expandDefault || part.phase !== "done")
  const ticking = part.phase === "running" && part.durationMs === null
  const elapsed = part.durationMs
    ?? (part.startedAt === null
      ? null
      : Math.max(0, now - part.startedAt))

  useEffect(() => {
    if (!ticking)
      return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [ticking])

  return (
    <div className={cx(styles.tool, part.isError && styles.toolFailed)}>
      <button type="button" className={styles.toolHeader} onClick={() => setOverride(!open)}>
        <Caret open={open} />
        <span className={styles.toolName}>{part.name}</span>
        <span>{TOOL_PHASE[part.phase]}</span>
        {elapsed === null
          ? null
          : <span className={styles.toolTime}>{formatDuration(elapsed)}</span>}
      </button>
      {open
        ? (
            <div className={styles.toolBodyGroup}>
              {part.args === ""
                ? null
                : <div className={styles.toolBody}>{part.args}</div>}
              {part.result === null
                ? null
                : (
                    <div className={cx(styles.toolBody, part.isError && styles.toolError)}>
                      {part.result}
                    </div>
                  )}
            </div>
          )
        : null}
    </div>
  )
}

function textOf(item: Extract<ChatItem, { kind: "message" }>): string {
  return item.parts
    .filter(part => part.kind === "text")
    .map(part => part.kind === "text"
      ? part.text
      : "")
    .join("")
    .trim()
}

interface PartSegment {
  id: string
  label: "生成中" | "助手" | null
  parts: ChatPart[]
}

/** 把消息切成段落, 结论与思考不连在一起 */
function segmentsOf(item: ChatMessage): PartSegment[] {
  if (item.parts.length === 0) {
    return [
      {
        id: item.id,
        label: item.pending ? "生成中" : "助手",
        parts: [],
      },
    ]
  }

  const groups: { id: string, parts: ChatPart[] }[] = []

  for (const part of item.parts) {
    const current = groups.at(-1)
    const isNew = current === undefined
      || part.kind === "thinking"
      || (part.kind === "text" && current.parts.some(prev => prev.kind !== "text"))

    if (isNew) {
      groups.push({
        id: part.id,
        parts: [part],
      })
    }
    else {
      current.parts.push(part)
    }
  }

  return groups.map((group): PartSegment => ({
    ...group,
    label: group.parts.some(part => part.kind === "text")
      ? (item.pending ? "生成中" : "助手")
      : null,
  }))
}

function PartBlock({ part }: Readonly<{ part: ChatPart }>): ReactNode {
  if (part.kind === "text")
    return <Markdown text={part.text} />
  if (part.kind === "thinking")
    return <ThinkingBlock text={part.text} />
  return <ToolBlock part={part} />
}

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

function MessageActions({ role, text, userIndex, pending, onRegenerate, onEdit, onFork }: Readonly<{
  role: "user" | "assistant"
  text: string
  userIndex: number
  pending: boolean
  onRegenerate: (userIndex: number) => void
  onEdit: (userIndex: number, text: string) => void
  onFork: (userIndex: number) => void
}>): ReactNode {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(text)
  const blocked = pending || userIndex < 0

  if (text === "")
    return null

  if (role === "assistant") {
    return (
      <div className={styles.actions}>
        <CopyButton text={text} />
        <IconButton
          size="sm"
          label="重新生成"
          disabled={blocked}
          onClick={() => onRegenerate(userIndex)}
        >
          <Icon name="nav.refresh" />
        </IconButton>
      </div>
    )
  }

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
        <IconButton
          size="sm"
          label="从这里分叉"
          disabled={blocked}
          onClick={() => onFork(userIndex)}
        >
          <Icon name="plugin.git-branch" />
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

export function TranscriptView({ items, onRegenerate, onEdit, onFork }: Readonly<{
  items: ChatItem[]
  onRegenerate: (userIndex: number) => void
  onEdit: (userIndex: number, text: string) => void
  onFork: (userIndex: number) => void
}>): ReactNode {
  const endRef = useRef<HTMLDivElement>(null)
  const pending = items.some(item => item.kind === "message" && item.pending)
  let userCount = -1

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [items, pending])

  return (
    <div className={styles.transcript}>
      {items.map((item) => {
        if (item.kind === "notice") {
          return (
            <p key={item.id} className={NOTICE_CLASS[item.level]}>
              {item.text}
            </p>
          )
        }

        if (item.role === "user")
          userCount += 1

        const userIndex = userCount

        return (
          <div key={item.id} className={cx(styles.message, item.role === "user" && styles.messageUser)}>
            {item.role === "user"
              ? (
                  <>
                    <div className={styles.bubble}>{textOf(item)}</div>
                    <MessageActions
                      role="user"
                      text={textOf(item)}
                      userIndex={userIndex}
                      pending={pending}
                      onRegenerate={onRegenerate}
                      onEdit={onEdit}
                      onFork={onFork}
                    />
                  </>
                )
              : (
                  <>
                    {segmentsOf(item).map(segment => (
                      <div key={segment.id} className={styles.segment}>
                        {segment.label === null
                          ? null
                          : <span className={styles.role}>{segment.label}</span>}
                        {segment.parts.map(part => <PartBlock key={part.id} part={part} />)}
                      </div>
                    ))}
                    {item.error === null
                      ? null
                      : <p className={styles.noticeError}>{item.error}</p>}
                    <MessageActions
                      role="assistant"
                      text={textOf(item)}
                      userIndex={userIndex}
                      pending={pending}
                      onRegenerate={onRegenerate}
                      onEdit={onEdit}
                      onFork={onFork}
                    />
                  </>
                )}
          </div>
        )
      })}
      <div ref={endRef} />
    </div>
  )
}
