import type { ReactNode } from "react"
import type { ChatItem } from "@/runtime/agent/chat"
import { cx } from "@iotabox/ui"
import { useEffect, useRef } from "react"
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
                          return <div key={part.id} className={styles.thinking}>{part.text}</div>
                        return (
                          <div key={part.id} className={styles.tool}>
                            <div className={styles.toolHeader}>
                              <span className={styles.toolName}>{part.name}</span>
                              <span>{TOOL_PHASE[part.phase]}</span>
                            </div>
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
