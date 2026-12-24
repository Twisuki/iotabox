import type { ReactNode } from "react"
import type { Meta, Presenter, Summary, ToolContext } from "./types"
import { Code, Hint, Notice } from "./components"
import { argsOf, pathOf, readArgs, splitReadText, truncationNote } from "./parse"
import styles from "./tools.module.css"

function rangeText(offset: number | null, limit: number | null): string {
  if (offset === null && limit === null)
    return ""
  const start = offset ?? 1
  if (limit === null)
    return `:${start}`
  const end = start + limit - 1
  return `:${start}-${end}`
}

function readSummary(ctx: ToolContext): Summary | null {
  const args = readArgs(ctx)
  if (args === null)
    return null

  const meta: Meta[] = []
  const range = rangeText(args.offset, args.limit)
  if (range !== "")
    meta.push({ text: range, numeric: true })
  if (ctx.result?.isError === true)
    meta.push({ text: "失败", tone: "danger" })

  return {
    icon: "plugin.file",
    title: "读取",
    target: ctx.rel(args.path) ?? args.path,
    meta,
  }
}

function ReadBody({ ctx }: Readonly<{ ctx: ToolContext }>): ReactNode {
  const isError = ctx.result?.isError === true
  const raw = ctx.result?.text ?? ""

  if (isError)
    return <Code text={raw} tone="error" />

  const args = readArgs(ctx)
  const { text, notice } = splitReadText(raw)
  const notes: string[] = []
  if (notice !== null) {
    notes.push(notice)
  }
  else {
    const truncation = truncationNote(ctx.result?.details)
    if (truncation !== null)
      notes.push(truncation)
  }

  return (
    <div className={styles.stack}>
      {text === ""
        ? (ctx.phase === "running" || ctx.phase === "streaming"
            ? <Hint>等待结果</Hint>
            : <Hint>空文件</Hint>)
        : <Code text={text} startLine={args?.offset ?? 1} />}
      {notes.map(note => <Notice key={note} tone="warning">{note}</Notice>)}
    </div>
  )
}

/** 参数形状命中: 只有路径, 无写入或编辑字段的读取类工具 */
export function isReadShape(ctx: ToolContext): boolean {
  const args = argsOf(ctx)
  if (args === null)
    return false
  if (!ctx.name.toLowerCase().includes("read"))
    return false
  return pathOf(args) !== null
    && args.content === undefined
    && args.edits === undefined
    && args.command === undefined
    && args.pattern === undefined
}

export const readPresenter: Presenter = {
  summary: readSummary,
  body: ReadBody,
}
