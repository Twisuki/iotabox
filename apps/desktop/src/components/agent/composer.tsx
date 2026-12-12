import type { KeyboardEvent, ReactNode } from "react"
import type { AgentCommand } from "@/runtime/agent/protocol"
import { Icon } from "@iotabox/icons"
import { cx, IconButton, Scroll } from "@iotabox/ui"
import { useState } from "react"
import styles from "./agent.module.css"

const PALETTE_HEIGHT = 200

export function Composer({ busy, commands, onSend, onStop }: Readonly<{
  busy: boolean
  commands: AgentCommand[]
  onSend: (text: string) => void
  onStop: () => void
}>): ReactNode {
  const [text, setText] = useState("")
  const [cursor, setCursor] = useState(0)

  const query = /^\/(\S*)$/u.exec(text)?.[1] ?? null
  const matches = query === null
    ? []
    : commands.filter(item => item.name.startsWith(query))
  const active = Math.min(cursor, Math.max(matches.length - 1, 0))
  const current = matches[active]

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
    <div className={styles.composerWrap} onKeyDown={handleKeyDown}>
      {matches.length === 0
        ? null
        : (
            <Scroll maxHeight={PALETTE_HEIGHT} className={styles.palette}>
              <ul className={styles.paletteList}>
                {matches.map((command, index) => (
                  <li key={command.name}>
                    <button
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
        <textarea
          className={styles.inputField}
          rows={2}
          value={text}
          placeholder={busy ? "生成中, 回车插话" : "回车发送, Shift 加回车换行, / 唤起命令"}
          onChange={event => setText(event.target.value)}
        />
        <div className={styles.inputFooter}>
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
