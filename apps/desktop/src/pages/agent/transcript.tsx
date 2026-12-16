import type { ReactNode, PointerEvent as ReactPointerEvent } from "react"
import type { ChatItem, ChatPart } from "@/runtime/agent/chat"
import { cx } from "@iotabox/ui"
import { useEffect, useRef, useState } from "react"
import styles from "./agent.module.css"
import { MessageActions } from "./components/message-actions"
import { ThinkingBlock } from "./components/thinking-block"
import { ToolBlock } from "./components/tool-block"
import { segmentsOf, textOf } from "./lib/segments"
import { Markdown } from "./markdown"

const STICK_THRESHOLD = 32
const SCROLLBAR_LINGER_MS = 1200
const SCROLLBAR_MIN_HEIGHT = 24
const SCROLLBAR_INSET = 6

const NOTICE_CLASS = {
  info: styles.notice,
  warn: cx(styles.notice, styles.noticeWarn),
  error: cx(styles.notice, styles.noticeError),
}

function PartBlock({ part }: Readonly<{ part: ChatPart }>): ReactNode {
  if (part.kind === "text")
    return <Markdown text={part.text} />
  if (part.kind === "thinking")
    return <ThinkingBlock text={part.text} />
  return <ToolBlock part={part} />
}

function syncThumb(list: HTMLDivElement | null, thumb: HTMLDivElement | null): boolean {
  if (list === null || thumb === null)
    return false

  const { scrollTop, scrollHeight, clientHeight } = list
  if (scrollHeight <= clientHeight + 1) {
    thumb.style.height = "0px"
    return false
  }

  const track = clientHeight - SCROLLBAR_INSET * 2
  if (track <= 0) {
    thumb.style.height = "0px"
    return false
  }

  const height = Math.min(track, Math.max(SCROLLBAR_MIN_HEIGHT, Math.round((clientHeight / scrollHeight) * track)))
  const maxTop = track - height
  const range = scrollHeight - clientHeight
  const top = range <= 0
    ? 0
    : Math.round((scrollTop / range) * maxTop)
  thumb.style.height = `${height}px`
  thumb.style.transform = `translateY(${top}px)`
  return true
}

export function TranscriptView({ items, onRegenerate, onEdit, onFork }: Readonly<{
  items: ChatItem[]
  onRegenerate: (userIndex: number) => void
  onEdit: (userIndex: number, text: string) => void
  onFork: (userIndex: number) => void
}>): ReactNode {
  const listRef = useRef<HTMLDivElement>(null)
  const thumbRef = useRef<HTMLDivElement>(null)
  const stickRef = useRef(true)
  const hideTimerRef = useRef<number | null>(null)
  const draggingRef = useRef(false)
  const hoverRef = useRef(false)
  const dragDetachRef = useRef<(() => void) | null>(null)
  const overflowRef = useRef(false)
  const [scrollbarVisible, setScrollbarVisible] = useState(false)
  const pending = items.some(item => item.kind === "message" && item.pending)
  let userCount = -1

  function hideScrollbarLater(): void {
    if (hideTimerRef.current !== null)
      window.clearTimeout(hideTimerRef.current)
    hideTimerRef.current = window.setTimeout(() => {
      hideTimerRef.current = null
      if (!draggingRef.current && !hoverRef.current)
        setScrollbarVisible(false)
    }, SCROLLBAR_LINGER_MS)
  }

  function revealScrollbar(): void {
    if (!overflowRef.current)
      return
    setScrollbarVisible(true)
    hideScrollbarLater()
  }

  function startThumbDrag(event: ReactPointerEvent<HTMLDivElement>): void {
    event.preventDefault()
    const list = listRef.current
    const thumb = thumbRef.current
    if (list === null || thumb === null)
      return

    const height = thumb.getBoundingClientRect().height
    const track = list.clientHeight - SCROLLBAR_INSET * 2 - height
    const range = list.scrollHeight - list.clientHeight
    if (track <= 0 || range <= 0)
      return

    const startY = event.clientY
    const startScroll = list.scrollTop
    draggingRef.current = true
    revealScrollbar()

    const handleMove = (move: globalThis.PointerEvent): void => {
      const delta = ((move.clientY - startY) / track) * range
      list.scrollTop = Math.min(Math.max(startScroll + delta, 0), range)
    }
    const finish = (): void => {
      draggingRef.current = false
      dragDetachRef.current?.()
      dragDetachRef.current = null
      hideScrollbarLater()
    }

    window.addEventListener("pointermove", handleMove)
    window.addEventListener("pointerup", finish, { once: true })
    window.addEventListener("pointercancel", finish, { once: true })
    dragDetachRef.current = () => {
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", finish)
      window.removeEventListener("pointercancel", finish)
    }
  }

  useEffect(() => {
    const list = listRef.current
    if (list !== null && stickRef.current)
      list.scrollTop = list.scrollHeight
    overflowRef.current = syncThumb(listRef.current, thumbRef.current)
  }, [items, pending])

  useEffect(() => {
    const list = listRef.current
    if (list === null)
      return

    const observer = new ResizeObserver(() => {
      overflowRef.current = syncThumb(list, thumbRef.current)
    })
    observer.observe(list)

    return () => {
      observer.disconnect()
    }
  }, [])

  useEffect(() => () => {
    if (hideTimerRef.current !== null)
      window.clearTimeout(hideTimerRef.current)
    dragDetachRef.current?.()
  }, [])

  return (
    <div className={styles.transcriptArea}>
      <div
        ref={listRef}
        className={styles.transcript}
        onScroll={(event) => {
          const list = event.currentTarget
          stickRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < STICK_THRESHOLD
          overflowRef.current = syncThumb(list, thumbRef.current)
          revealScrollbar()
        }}
      >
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
      </div>

      <div
        ref={thumbRef}
        className={cx(styles.scrollThumb, scrollbarVisible && styles.scrollThumbVisible)}
        onPointerDown={startThumbDrag}
        onPointerEnter={() => {
          hoverRef.current = true
          if (hideTimerRef.current !== null) {
            window.clearTimeout(hideTimerRef.current)
            hideTimerRef.current = null
          }
        }}
        onPointerLeave={() => {
          hoverRef.current = false
          hideScrollbarLater()
        }}
      />
    </div>
  )
}
