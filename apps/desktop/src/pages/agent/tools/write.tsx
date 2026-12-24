import type { ReactNode } from "react"
import type { Meta, Presenter, Summary, ToolContext } from "./types"
import { Code, Hint } from "./components"
import { argsOf, countLines, pathOf, writeArgs } from "./parse"
import styles from "./tools.module.css"

function writeSummary(ctx: ToolContext): Summary | null {
  const args = writeArgs(ctx)
  if (args === null)
    return null

  const meta: Meta[] = []
  if (ctx.result?.isError === true)
    meta.push({ text: "失败", tone: "danger" })
  else
    meta.push({ text: `+${countLines(args.content)} 行`, numeric: true })

  const target = args.path === null
    ? null
    : (ctx.rel(args.path) ?? args.path)

  return {
    icon: "plugin.file",
    title: "写入",
    target,
    meta,
  }
}

function WriteBody({ ctx }: Readonly<{ ctx: ToolContext }>): ReactNode {
  const isError = ctx.result?.isError === true
  if (isError)
    return <Code text={ctx.result?.text ?? ""} tone="error" />

  const args = writeArgs(ctx)
  const content = args?.content ?? ""
  if (content === "")
    return <Hint>空文件</Hint>

  return (
    <div className={styles.stack}>
      <Code text={content} startLine={1} />
    </div>
  )
}

/** 参数形状命中: path 与 content 均为字符串, 且没有 edits */
export function isWriteShape(ctx: ToolContext): boolean {
  const args = argsOf(ctx)
  if (args === null)
    return false
  return pathOf(args) !== null
    && typeof args.content === "string"
    && args.edits === undefined
}

export const writePresenter: Presenter = {
  summary: writeSummary,
  body: WriteBody,
}
