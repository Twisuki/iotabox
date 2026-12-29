import type { ReactNode } from "react"
import type { ChatItem, ChatPart } from "@/runtime/agent/chat"
import { cx, Scroll } from "@iotabox/ui"
import { useEffect, useMemo, useRef, useState } from "react"
import styles from "./agent.module.css"
import { MessageActions } from "./components/message-actions"
import { ThinkingBlock } from "./components/thinking-block"
import { ToolBlock } from "./components/tool-block"
import { segmentsOf, textOf } from "./lib/segments"
import { useVirtualList } from "./lib/use-virtual"
import { Markdown } from "./markdown"

const STICK_THRESHOLD = 32

const NOTICE_CLASS = {
  info: styles.notice,
  warn: cx(styles.notice, styles.noticeWarn),
  error: cx(styles.notice, styles.noticeError),
}

function estimateOf(item: ChatItem): number {
  if (item.kind === "notice")
    return 28
  if (item.role === "user")
    return 96
  return item.parts.length === 0
    ? 120
    : 240
}

function PartBlock({ part, now, cwd }: Readonly<{
  part: ChatPart
  now: number
  cwd: string | null
}>): ReactNode {
  if (part.kind === "text")
    return <Markdown text={part.text} />
  if (part.kind === "thinking")
    return <ThinkingBlock text={part.text} />
  return <ToolBlock part={part} now={now} cwd={cwd} />
}

/** 只在存在运行中工具时推进的时钟, 供工具卡片计时 */
function useClock(active: boolean): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!active)
      return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active])

  return now
}

export function TranscriptView({ items, cwd, onRegenerate, onEdit, onFork }: Readonly<{
  items: ChatItem[]
  cwd: string | null
  onRegenerate: (userIndex: number) => void
  onEdit: (userIndex: number, text: string) => void
  onFork: (userIndex: number) => void
}>): ReactNode {
  const listRef = useRef<HTMLDivElement>(null)
  const stickRef = useRef(true)
  const { start, end, topSpacer, bottomSpacer, rowRef, onScroll } = useVirtualList(items, estimateOf, listRef, stickRef)
  const pending = items.some(item => item.kind === "message" && item.pending)
  const running = items.some(item => item.kind === "message"
    && item.parts.some(part => part.kind === "tool" && part.phase === "running"))
  const now = useClock(running)
  const lastAssistant = items.findLastIndex(item => item.kind === "message" && item.role === "assistant")

  const userIndexes = useMemo(() => {
    const indexes = items.map(() => -1)
    let count = -1
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index]
      if (item !== undefined && item.kind === "message" && item.role === "user")
        count += 1
      indexes[index] = count
    }
    return indexes
  }, [items])

  return (
    <Scroll
      ref={listRef}
      grow
      onScroll={(event) => {
        const list = event.currentTarget
        stickRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < STICK_THRESHOLD
        onScroll()
      }}
    >
      <div className={styles.transcriptContent}>
        {topSpacer > 0
          ? <div style={{ height: topSpacer }} />
          : null}

        {items.slice(start, end).map((item, offset) => {
          const index = start + offset
          const userIndex = userIndexes[index] ?? -1

          return (
            <div key={item.id} ref={rowRef(item.id)}>
              {item.kind === "notice"
                ? (
                    <p className={NOTICE_CLASS[item.level]}>
                      {item.text}
                    </p>
                  )
                : item.role === "user"
                  ? (
                      <div className={cx(styles.message, styles.messageUser)}>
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
                      </div>
                    )
                  : (
                      <div className={styles.message}>
                        {segmentsOf(item).map(segment => (
                          <div key={segment.id} className={styles.segment}>
                            {segment.label === null
                              ? null
                              : <span className={styles.role}>{segment.label}</span>}
                            {segment.parts.map(part => <PartBlock key={part.id} part={part} now={now} cwd={cwd} />)}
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
                          last={index === lastAssistant}
                          onRegenerate={onRegenerate}
                          onEdit={onEdit}
                          onFork={onFork}
                        />
                      </div>
                    )}
            </div>
          )
        })}

        {bottomSpacer > 0
          ? <div style={{ height: bottomSpacer }} />
          : null}
      </div>
    </Scroll>
  )
}
