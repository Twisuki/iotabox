import type { ReactNode } from "react"
import type { Meta, Presenter, Summary, ToolContext } from "./types"
import { Code, Hint, Lines, Notice } from "./components"
import { argsOf, detailsOf, findArgs, grepArgs, grepLines, isEmptyResult, lsArgs, plainLines, splitTrailingNotice, truncationNote } from "./parse"
import styles from "./tools.module.css"

function limitNote(details: unknown, key: string, label: string): string | null {
  const value = detailsOf(details)?.[key]
  return typeof value === "number"
    ? `已达${label} (${value})`
    : null
}

function hasLimit(details: unknown, keys: string[]): boolean {
  const record = detailsOf(details)
  if (record === null)
    return false
  if (truncationNote(details) !== null)
    return true
  return keys.some((key) => {
    const value = record[key]
    return typeof value === "number" || value === true
  })
}

function grepNotes(details: unknown, notice: string | null): string[] {
  const notes: string[] = []
  const limit = limitNote(details, "matchLimitReached", "命中上限")
  if (limit !== null)
    notes.push(limit)
  const truncation = truncationNote(details)
  if (truncation !== null)
    notes.push(truncation)
  if (detailsOf(details)?.linesTruncated === true)
    notes.push("部分行已截断")
  if (notes.length === 0 && notice !== null)
    notes.push(notice)
  return notes
}

function findNotes(details: unknown, notice: string | null): string[] {
  const notes: string[] = []
  const limit = limitNote(details, "resultLimitReached", "结果上限")
  if (limit !== null)
    notes.push(limit)
  const truncation = truncationNote(details)
  if (truncation !== null)
    notes.push(truncation)
  if (notes.length === 0 && notice !== null)
    notes.push(notice)
  return notes
}

function lsNotes(details: unknown, notice: string | null): string[] {
  const notes: string[] = []
  const limit = limitNote(details, "entryLimitReached", "条目上限")
  if (limit !== null)
    notes.push(limit)
  const truncation = truncationNote(details)
  if (truncation !== null)
    notes.push(truncation)
  if (notes.length === 0 && notice !== null)
    notes.push(notice)
  return notes
}

function scopeOf(ctx: ToolContext, path: string | null): string {
  return path === null
    ? "."
    : (ctx.rel(path) ?? path)
}

function grepSummary(ctx: ToolContext): Summary | null {
  const args = grepArgs(ctx)
  if (args === null)
    return null

  const meta: Meta[] = []
  if (ctx.result?.isError === true) {
    meta.push({ text: "失败", tone: "danger" })
  }
  else if (ctx.result !== null) {
    const { text } = splitTrailingNotice(ctx.result.text)
    const count = isEmptyResult(text)
      ? 0
      : grepLines(text).filter(line => !line.muted).length
    meta.push({ text: `${count} 处`, numeric: true })
    if (hasLimit(ctx.result.details, ["matchLimitReached", "linesTruncated"]))
      meta.push({ text: "已截断", tone: "danger" })
  }

  const glob = args.glob === null
    ? ""
    : ` (${args.glob})`

  return {
    icon: "nav.search",
    title: "搜索",
    target: `/${args.pattern}/ in ${scopeOf(ctx, args.path)}${glob}`,
    meta,
  }
}

function GrepBody({ ctx }: Readonly<{ ctx: ToolContext }>): ReactNode {
  const isError = ctx.result?.isError === true
  const raw = ctx.partial?.text ?? ctx.result?.text ?? ""
  if (isError) {
    const text = ctx.result?.text ?? ""
    return text === ""
      ? <Hint>搜索失败</Hint>
      : <Code text={text} tone="error" />
  }

  const { text, notice } = splitTrailingNotice(raw)
  const notes = grepNotes(ctx.result?.details, notice)
  return (
    <div className={styles.stack}>
      {isEmptyResult(text)
        ? <Hint>无匹配</Hint>
        : <Lines items={grepLines(text)} />}
      {notes.map(note => <Notice key={note} tone="warning">{note}</Notice>)}
    </div>
  )
}

function findSummary(ctx: ToolContext): Summary | null {
  const args = findArgs(ctx)
  if (args === null)
    return null

  const meta: Meta[] = []
  if (ctx.result?.isError === true) {
    meta.push({ text: "失败", tone: "danger" })
  }
  else if (ctx.result !== null) {
    const { text } = splitTrailingNotice(ctx.result.text)
    const count = isEmptyResult(text)
      ? 0
      : plainLines(text).length
    meta.push({ text: `${count} 个文件`, numeric: true })
    if (hasLimit(ctx.result.details, ["resultLimitReached"]))
      meta.push({ text: "已截断", tone: "danger" })
  }

  return {
    icon: "nav.search",
    title: "查找",
    target: `${args.pattern} in ${scopeOf(ctx, args.path)}`,
    meta,
  }
}

function FindBody({ ctx }: Readonly<{ ctx: ToolContext }>): ReactNode {
  const isError = ctx.result?.isError === true
  const raw = ctx.partial?.text ?? ctx.result?.text ?? ""
  if (isError) {
    const text = ctx.result?.text ?? ""
    return text === ""
      ? <Hint>查找失败</Hint>
      : <Code text={text} tone="error" />
  }

  const { text, notice } = splitTrailingNotice(raw)
  const notes = findNotes(ctx.result?.details, notice)
  return (
    <div className={styles.stack}>
      {isEmptyResult(text)
        ? <Hint>无结果</Hint>
        : <Lines items={plainLines(text)} />}
      {notes.map(note => <Notice key={note} tone="warning">{note}</Notice>)}
    </div>
  )
}

function lsSummary(ctx: ToolContext): Summary | null {
  if (argsOf(ctx) === null)
    return null
  const args = lsArgs(ctx)
  const meta: Meta[] = []
  if (ctx.result?.isError === true) {
    meta.push({ text: "失败", tone: "danger" })
  }
  else if (ctx.result !== null) {
    const { text } = splitTrailingNotice(ctx.result.text)
    if (isEmptyResult(text)) {
      meta.push({ text: "空目录", tone: "muted" })
    }
    else {
      meta.push({ text: `${plainLines(text).length} 项`, numeric: true })
      if (hasLimit(ctx.result.details, ["entryLimitReached"]))
        meta.push({ text: "已截断", tone: "danger" })
    }
  }

  return {
    icon: "plugin.folder",
    title: "列出",
    target: scopeOf(ctx, args.path),
    meta,
  }
}

function LsBody({ ctx }: Readonly<{ ctx: ToolContext }>): ReactNode {
  const isError = ctx.result?.isError === true
  const raw = ctx.result?.text ?? ""
  if (isError) {
    const text = ctx.result?.text ?? ""
    return text === ""
      ? <Hint>列出失败</Hint>
      : <Code text={text} tone="error" />
  }

  const { text, notice } = splitTrailingNotice(raw)
  const notes = lsNotes(ctx.result?.details, notice)
  return (
    <div className={styles.stack}>
      {isEmptyResult(text)
        ? <Hint>空目录</Hint>
        : <Lines items={plainLines(text)} />}
      {notes.map(note => <Notice key={note} tone="warning">{note}</Notice>)}
    </div>
  )
}

/** 参数形状命中: pattern 为字符串且带有 glob / ignoreCase / literal 之一 */
export function isGrepShape(ctx: ToolContext): boolean {
  const args = argsOf(ctx)
  if (args === null || typeof args.pattern !== "string")
    return false
  return args.glob !== undefined
    || args.ignoreCase !== undefined
    || args.literal !== undefined
}

export const grepPresenter: Presenter = {
  summary: grepSummary,
  body: GrepBody,
}

export const findPresenter: Presenter = {
  summary: findSummary,
  body: FindBody,
}

export const lsPresenter: Presenter = {
  summary: lsSummary,
  body: LsBody,
}
