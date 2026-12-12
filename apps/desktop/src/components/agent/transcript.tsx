import type { ReactNode } from "react"
import type { ChatItem } from "@/runtime/agent/chat"
import { Icon } from "@iotabox/icons"
import { cx } from "@iotabox/ui"
import { useEffect, useRef, useState } from "react"
import { useAgentStore } from "@/stores/agent"
import styles from "./agent.module.css"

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
        ? <div className={styles.thinking}>{text}</div>
        : null}
    </div>
  )
}

function ToolBlock({ part }: Readonly<{ part: Extract<ChatItem, { kind: "message" }>["parts"][number] & { kind: "tool" } }>): ReactNode {
  const expandDefault = useAgentStore(state => state.expandTools)
  const [override, setOverride] = useState<boolean | null>(null)
  const open = override ?? (expandDefault || part.phase !== "done")

  return (
    <div className={cx(styles.tool, part.isError && styles.toolFailed)}>
      <button type="button" className={styles.toolHeader} onClick={() => setOverride(!open)}>
        <Caret open={open} />
        <span className={styles.toolName}>{part.name}</span>
        <span>{TOOL_PHASE[part.phase]}</span>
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

export function TranscriptView({ items }: Readonly<{ items: ChatItem[] }>): ReactNode {
  const endRef = useRef<HTMLDivElement>(null)
  const pending = items.some(item => item.kind === "message" && item.pending)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [items, pending])

  return (
    <div className={styles.transcript}>
      {items.map(item => item.kind === "notice"
        ? (
            <p key={item.id} className={NOTICE_CLASS[item.level]}>
              {item.text}
            </p>
          )
        : (
            <div key={item.id} className={cx(styles.message, item.role === "user" && styles.messageUser)}>
              {item.role === "user"
                ? item.parts.map(part => (
                    <div key={part.id} className={styles.bubble}>
                      {part.kind === "text"
                        ? part.text
                        : null}
                    </div>
                  ))
                : (
                    <>
                      <span className={styles.role}>{item.pending ? "生成中" : "助手"}</span>
                      {item.parts.map((part) => {
                        if (part.kind === "text")
                          return <div key={part.id} className={styles.plain}>{part.text}</div>
                        if (part.kind === "thinking")
                          return <ThinkingBlock key={part.id} text={part.text} />
                        return <ToolBlock key={part.id} part={part} />
                      })}
                      {item.error === null
                        ? null
                        : <p className={styles.noticeError}>{item.error}</p>}
                    </>
                  )}
            </div>
          ))}
      <div ref={endRef} />
    </div>
  )
}
