import type { ReactNode } from "react"
import type { ShellStatus } from "./parse"
import type { Meta, Presenter, Summary, ToolContext } from "./types"
import { memo } from "react"
import { Code, Hint, Notice, Section } from "./components"
import { firstLine, formatDuration } from "./format"
import { argsOf, detailsOf, shellArgs, splitShellText, str, truncationNote } from "./parse"
import styles from "./tools.module.css"

const RUNNING_TAIL_LINES = 12
const DURATION_VISIBLE_MS = 1000

interface Note {
  tone: "muted" | "warning" | "danger"
  text: string
}

function statusNotes(status: ShellStatus, details: unknown): Note[] {
  const notes: Note[] = []

  if (status.kind === "timeout") {
    notes.push({
      tone: "danger",
      text: status.seconds === null
        ? "命令超时"
        : `命令超时 (${status.seconds} 秒)`,
    })
  }
  else if (status.kind === "aborted") {
    notes.push({ tone: "danger", text: "命令已中断" })
  }
  else if (status.kind === "terminated") {
    notes.push({ tone: "danger", text: "命令未返回退出码" })
  }

  const truncation = truncationNote(details)
  if (truncation !== null)
    notes.push({ tone: "warning", text: truncation })
  else if (status.notice !== null)
    notes.push({ tone: "warning", text: status.notice })

  const fullOutputPath = str(detailsOf(details)?.fullOutputPath)
  if (fullOutputPath !== null)
    notes.push({ tone: "muted", text: `全量输出: ${fullOutputPath}` })

  return notes
}

function shellSummary(ctx: ToolContext): Summary | null {
  const args = shellArgs(ctx)
  if (args === null)
    return null

  const meta: Meta[] = []
  if (ctx.phase === "running" && ctx.elapsed !== null) {
    meta.push({
      text: formatDuration(ctx.elapsed),
      numeric: true,
    })
  }
  else if (ctx.durationMs !== null && ctx.durationMs >= DURATION_VISIBLE_MS) {
    meta.push({
      text: formatDuration(ctx.durationMs),
      numeric: true,
    })
  }

  if (args.timeout !== null)
    meta.push({ text: `超时 ${args.timeout}s`, tone: "muted" })

  if (ctx.result?.isError === true) {
    const { status } = splitShellText(ctx.result.text)
    if (status.kind === "timeout") {
      meta.push({ text: "超时", tone: "danger" })
    }
    else if (status.kind === "aborted") {
      meta.push({ text: "已中断", tone: "danger" })
    }
    else if (status.exitCode !== null) {
      meta.push({
        text: `退出 ${status.exitCode}`,
        tone: "danger",
        numeric: true,
      })
    }
    else {
      meta.push({ text: "失败", tone: "danger" })
    }
  }

  return {
    icon: "plugin.terminal",
    title: ctx.name === "powershell"
      ? "运行 (pwsh)"
      : "运行",
    target: firstLine(args.command, 100),
    meta,
  }
}

const ShellBody = memo(({ ctx }: Readonly<{ ctx: ToolContext }>): ReactNode => {
  const args = shellArgs(ctx)
  const command = args?.command ?? ctx.rawArgs
  const isError = ctx.result?.isError === true
  const raw = ctx.partial?.text ?? ctx.result?.text ?? ""
  const { text, status } = splitShellText(raw)
  const lines = text === ""
    ? []
    : text.split("\n")
  const omitted = ctx.phase === "running" && lines.length > RUNNING_TAIL_LINES
    ? lines.length - RUNNING_TAIL_LINES
    : 0
  const shown = omitted > 0
    ? lines.slice(-RUNNING_TAIL_LINES)
    : lines
  const notes = statusNotes(status, ctx.result?.details)

  return (
    <div className={styles.stack}>
      <Section label="命令">
        <Code text={command} />
      </Section>
      {shown.length === 0
        ? (ctx.phase === "done"
            ? <Hint>无输出</Hint>
            : <Hint>等待输出</Hint>)
        : (
            <Section label="输出">
              {omitted > 0
                ? (
                    <Notice tone="muted">
                      前面
                      {omitted}
                      {" "}
                      行已省略, 仅显示末尾
                    </Notice>
                  )
                : null}
              <Code text={shown.join("\n")} tone={isError ? "error" : undefined} />
            </Section>
          )}
      {notes.map(note => (
        <Notice key={note.text} tone={note.tone}>{note.text}</Notice>
      ))}
    </div>
  )
})

/** 参数形状命中: 有字符串 command */
export function isShellShape(ctx: ToolContext): boolean {
  const args = argsOf(ctx)
  return args !== null && typeof args.command === "string"
}

export const bashPresenter: Presenter = {
  summary: shellSummary,
  body: ShellBody,
}
