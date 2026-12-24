import type { ReactNode } from "react"
import type { Meta, Presenter, Summary, ToolContext } from "./types"
import { Code, Diff, Hint } from "./components"
import { detailsOf, diffStats, editArgs, editStats, editsToDiff, parseDiff } from "./parse"
import styles from "./tools.module.css"

function diffOf(details: unknown): string | null {
  const diff = detailsOf(details)?.diff
  return typeof diff === "string" && diff !== ""
    ? diff
    : null
}

function editSummary(ctx: ToolContext): Summary | null {
  const args = editArgs(ctx)
  if (args === null)
    return null

  const meta: Meta[] = []
  if (ctx.result?.isError === true) {
    meta.push({ text: "失败", tone: "danger" })
  }
  else {
    const diff = diffOf(ctx.result?.details)
    const stats = diff === null
      ? editStats(args.edits)
      : diffStats(diff)
    meta.push({ text: `+${stats.added} -${stats.deleted}`, numeric: true })
  }

  const target = args.path === null
    ? null
    : (ctx.rel(args.path) ?? args.path)

  return {
    icon: "action.pencil",
    title: "修改",
    target,
    meta,
  }
}

function EditBody({ ctx }: Readonly<{ ctx: ToolContext }>): ReactNode {
  const isError = ctx.result?.isError === true
  if (isError) {
    const text = ctx.result?.text ?? ""
    return text === ""
      ? <Hint>修改失败</Hint>
      : <Code text={text} tone="error" />
  }

  const diff = diffOf(ctx.result?.details)
  if (diff !== null) {
    return (
      <div className={styles.stack}>
        <Diff entries={parseDiff(diff)} />
      </div>
    )
  }

  const args = editArgs(ctx)
  if (args === null)
    return <Hint>无变更</Hint>

  return (
    <div className={styles.stack}>
      {args.edits.map((item, index) => (
        // eslint-disable-next-line react/no-array-index-key
        <Diff key={index} entries={editsToDiff([item])} />
      ))}
    </div>
  )
}

/** 参数形状命中: edits 为非空数组, 元素含 oldText 与 newText */
export function isEditShape(ctx: ToolContext): boolean {
  return editArgs(ctx) !== null
}

export const editPresenter: Presenter = {
  summary: editSummary,
  body: EditBody,
}
