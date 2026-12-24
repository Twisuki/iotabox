import type { ReactNode } from "react"
import type { MetaTone } from "../tools"
import type { ToolPart } from "@/runtime/agent/chat"
import { Icon } from "@iotabox/icons"
import { cx, IconButton } from "@iotabox/ui"
import { createElement, memo, useEffect, useState } from "react"
import { writeClipboard } from "@/runtime/clipboard"
import { useAgentStore } from "@/stores/agent"
import { buildToolContext, presentTool } from "../tools"
import styles from "../tools/tools.module.css"
import { Caret } from "./caret"

const META_CLASS: Record<MetaTone, string | undefined> = {
  muted: styles.metaMuted,
  danger: styles.metaDanger,
  warning: styles.metaWarning,
  success: styles.metaSuccess,
}

function rawPayload(part: ToolPart): string {
  return JSON.stringify({
    name: part.name,
    args: part.args,
    result: part.result === null
      ? null
      : {
          text: part.result.text,
          isError: part.result.isError,
        },
    details: part.result?.details ?? null,
  }, null, 2)
}

function CopyRawButton({ part }: Readonly<{ part: ToolPart }>): ReactNode {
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
      label={copied ? "已复制" : "复制原始数据"}
      onClick={() => {
        void writeClipboard(rawPayload(part)).then(() => setCopied(true), () => undefined)
      }}
    >
      <Icon name={copied ? "action.check" : "action.copy"} />
    </IconButton>
  )
}

export const ToolBlock = memo(({ part, now, cwd }: Readonly<{
  part: ToolPart
  now: number
  cwd: string | null
}>): ReactNode => {
  const expandDefault = useAgentStore(state => state.expandTools)
  const [override, setOverride] = useState<boolean | null>(null)
  const open = override ?? (expandDefault || part.phase !== "done")
  const ctx = buildToolContext(part, now, cwd)
  const { summary, Body } = presentTool(ctx)
  const failed = part.result?.isError === true
  const target = summary.target ?? ""

  return (
    <div className={cx(styles.tool, failed && styles.toolFailed)}>
      <div className={styles.head}>
        <button type="button" className={styles.header} onClick={() => setOverride(!open)}>
          <Caret open={open} />
          <Icon name={summary.icon} className={styles.icon} />
          <span className={styles.title}>{summary.title}</span>
          {target === ""
            ? null
            : <span className={styles.target} title={target}>{target}</span>}
          {summary.meta === undefined || summary.meta.length === 0
            ? null
            : (
                <span className={styles.meta}>
                  {summary.meta.map((item, index) => (
                    <span
                      // eslint-disable-next-line react/no-array-index-key
                      key={index}
                      className={cx(
                        item.tone !== undefined && META_CLASS[item.tone],
                        item.numeric === true && styles.numeric,
                      )}
                    >
                      {item.text}
                    </span>
                  ))}
                </span>
              )}
        </button>
        {open
          ? <CopyRawButton part={part} />
          : null}
      </div>
      {open
        ? (
            <div className={styles.body}>
              {createElement(Body, { ctx })}
            </div>
          )
        : null}
    </div>
  )
})
