import type { KeyboardEvent, ReactNode } from "react"
import type { AgentCommand } from "@/runtime/agent/protocol"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, Progress, Scroll, Spinner } from "@iotabox/ui"
import { useEffect, useRef, useState } from "react"
import styles from "./agent.module.css"
import { useTextareaResize } from "./lib/use-resize"

const PALETTE_HEIGHT = 200

export interface ComposerUsage {
  /** 上下文占用百分比, 0 到 100 */
  percent: number
  /** 当前上下文 token 数 */
  tokens: number
  /** 模型上下文窗口 */
  contextWindow: number
  /** 会话累计花费, 美元 */
  cost: number
}

function formatTokens(value: number): string {
  return value >= 1000
    ? `${Math.round(value / 1000)}k`
    : String(value)
}

export function Composer({ busy, commands, usage, model, thinking, queueText, onSend, onStop, onTakeQueue }: Readonly<{
  busy: boolean
  commands: AgentCommand[]
  usage: ComposerUsage | null
  model: string | null
  thinking: string | null
  queueText: string
  onSend: (text: string) => void
  onStop: () => void
  onTakeQueue: () => Promise<string | null>
}>): ReactNode {
  const [text, setText] = useState("")
  const [cursor, setCursor] = useState(0)
  const [queueOverflow, setQueueOverflow] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const queueRef = useRef<HTMLDivElement>(null)
  const activeItemRef = useRef<HTMLButtonElement>(null)
  const { style: inputStyle, resizing, onResizeStart } = useTextareaResize(textareaRef)

  useEffect(() => {
    const node = queueRef.current
    if (node === null) {
      setQueueOverflow(false)
      return
    }

    const measure = (): void => {
      setQueueOverflow(node.scrollHeight > node.clientHeight + 1)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)

    return () => {
      observer.disconnect()
    }
  }, [queueText])

  const query = /^\/(\S*)$/u.exec(text)?.[1] ?? null
  const matches = query === null
    ? []
    : commands.filter(item => item.name.startsWith(query))
  const active = Math.min(cursor, Math.max(matches.length - 1, 0))
  const current = matches[active]

  useEffect(() => {
    if (matches.length === 0)
      return
    activeItemRef.current?.scrollIntoView({ block: "nearest" })
  }, [active, matches.length])

  function submit(): void {
    const value = text.trim()
    if (value === "")
      return
    setText("")
    setCursor(0)
    onSend(value)
  }

  function pick(command: AgentCommand): void {
    setText(`/${command.name} `)
    setCursor(0)
  }

  async function takeQueue(): Promise<void> {
    const taken = await onTakeQueue()
    if (taken === null || taken === "")
      return
    setText((current) => {
      const trimmed = current.trim()
      return trimmed === ""
        ? taken
        : `${taken}\n\n${trimmed}`
    })
    requestAnimationFrame(() => {
      const node = textareaRef.current
      if (node === null)
        return
      node.focus()
      node.setSelectionRange(node.value.length, node.value.length)
    })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
    if (matches.length > 0 && current !== undefined) {
      if (event.key === "ArrowDown") {
        event.preventDefault()
        setCursor(Math.min(active + 1, matches.length - 1))
        return
      }
      if (event.key === "ArrowUp") {
        event.preventDefault()
        setCursor(Math.max(active - 1, 0))
        return
      }
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault()
        pick(current)
        return
      }
    }

    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing)
      return
    event.preventDefault()
    submit()
  }

  return (
    <div className={cx(styles.composerWrap, resizing && styles.composerResizing)} onKeyDown={handleKeyDown}>
      <div className={styles.resizeHandle} onPointerDown={onResizeStart} />
      {matches.length === 0
        ? null
        : (
            <Scroll maxHeight={PALETTE_HEIGHT} className={styles.palette}>
              <ul className={styles.paletteList}>
                {matches.map((command, index) => (
                  <li key={command.name}>
                    <button
                      ref={index === active
                        ? activeItemRef
                        : undefined}
                      type="button"
                      className={cx(styles.paletteItem, index === active && styles.paletteActive)}
                      onMouseDown={(event) => {
                        event.preventDefault()
                        pick(command)
                      }}
                    >
                      <span className={styles.paletteName}>{`/${command.name}`}</span>
                      {command.description === undefined
                        ? null
                        : <span className={styles.paletteDesc}>{command.description}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </Scroll>
          )}

      <div className={styles.composer}>
        {queueText === ""
          ? null
          : (
              <div className={styles.queueBar}>
                <Spinner size="sm" />
                <div className={styles.queueTextWrap} title={queueText}>
                  <div ref={queueRef} className={styles.queueText}>{queueText}</div>
                  {queueOverflow
                    ? <div className={styles.queueMore}>…</div>
                    : null}
                </div>
                <IconButton
                  label="撤回"
                  size="sm"
                  onClick={() => {
                    void takeQueue()
                  }}
                >
                  <Icon name="action.undo" />
                </IconButton>
              </div>
            )}
        <textarea
          ref={textareaRef}
          className={styles.inputField}
          rows={2}
          style={inputStyle}
          value={text}
          placeholder={busy ? "生成中, 回车加入待插话" : "回车发送, Shift 加回车换行, / 唤起命令"}
          onChange={event => setText(event.target.value)}
        />
        <div className={styles.inputFooter}>
          <div className={styles.composerStatus}>
            {usage === null
              ? null
              : (
                  <>
                    <span className={styles.statusChip}>{`$${usage.cost.toFixed(2)}`}</span>
                    <span className={styles.statusSeparator} aria-hidden="true">|</span>
                    <span className={styles.contextGauge}>
                      <Progress
                        value={usage.percent / 100}
                        className={cx(
                          styles.contextBar,
                          usage.percent >= 90 && styles.contextBarDanger,
                          usage.percent >= 80 && usage.percent < 90 && styles.contextBarWarn,
                        )}
                      />
                      <span className={styles.statusChip}>{`${formatTokens(usage.tokens)} / ${formatTokens(usage.contextWindow)}`}</span>
                      <span className={styles.statusChip}>{`${usage.percent}%`}</span>
                    </span>
                  </>
                )}
            {model === null
              ? null
              : (
                  <>
                    <span className={styles.statusSeparator} aria-hidden="true">|</span>
                    <span className={cx(styles.statusChip, styles.statusModel)}>{model}</span>
                  </>
                )}
            {thinking === null
              ? null
              : (
                  <>
                    {usage === null && model === null
                      ? null
                      : <span className={styles.statusSeparator} aria-hidden="true">|</span>}
                    <span className={cx(styles.statusChip, styles.statusModel)}>{`thinking: ${thinking}`}</span>
                  </>
                )}
          </div>

          {busy
            ? (
                <IconButton
                  label="停止生成"
                  color="red"
                  className={styles.sendButton}
                  onClick={onStop}
                >
                  <Icon name="action.pause" />
                </IconButton>
              )
            : (
                <IconButton
                  label="发送"
                  variant="solid"
                  color="primary"
                  className={styles.sendButton}
                  onClick={submit}
                  disabled={text.trim() === ""}
                >
                  <Icon name="action.send" />
                </IconButton>
              )}
        </div>
      </div>
    </div>
  )
}
