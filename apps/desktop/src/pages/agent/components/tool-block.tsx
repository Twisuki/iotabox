import type { ReactNode } from "react"
import type { ToolPart } from "@/runtime/agent/chat"
import { cx, Scroll } from "@iotabox/ui"
import { useEffect, useState } from "react"
import { useAgentStore } from "@/stores/agent"
import styles from "../agent.module.css"
import { formatDuration } from "../lib/segments"
import { Caret } from "./caret"

const TOOL_PHASE = {
  streaming: "生成中",
  running: "执行中",
  done: "已完成",
}

export function ToolBlock({ part }: Readonly<{ part: ToolPart }>): ReactNode {
  const expandDefault = useAgentStore(state => state.expandTools)
  const [override, setOverride] = useState<boolean | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const open = override ?? (expandDefault || part.phase !== "done")
  const ticking = part.phase === "running" && part.durationMs === null
  const elapsed = part.durationMs
    ?? (part.startedAt === null
      ? null
      : Math.max(0, now - part.startedAt))
  const failed = part.result?.isError === true

  useEffect(() => {
    if (!ticking)
      return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [ticking])

  return (
    <div className={cx(styles.tool, failed && styles.toolFailed)}>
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
              {part.rawArgs === ""
                ? null
                : <Scroll maxHeight={220} className={styles.toolBody}>{part.rawArgs}</Scroll>}
              {part.result === null
                ? null
                : (
                    <Scroll maxHeight={220} className={cx(styles.toolBody, failed && styles.toolError)}>
                      {part.result.text}
                    </Scroll>
                  )}
            </div>
          )
        : null}
    </div>
  )
}
