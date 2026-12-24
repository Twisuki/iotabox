import type { ToolContext } from "./types"

export interface ReadArgs {
  path: string
  offset: number | null
  limit: number | null
}

export interface WriteArgs {
  path: string | null
  content: string
}

const READ_NOTICE = /\s*\[((?:Showing lines|Line \d+ is|\d+ more lines in file)[^\]]*)\]\s*$/

export function normalizeNewlines(text: string): string {
  return text.replace(/\r\n/g, "\n")
}

export function argsOf(ctx: ToolContext): Record<string, unknown> | null {
  if (ctx.args === null || typeof ctx.args !== "object" || Array.isArray(ctx.args))
    return null
  return ctx.args as Record<string, unknown>
}

export function str(value: unknown): string | null {
  return typeof value === "string" && value !== ""
    ? value
    : null
}

export function num(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value))
    return value
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    return Number.isFinite(parsed)
      ? parsed
      : null
  }
  return null
}

export function pathOf(args: Record<string, unknown>): string | null {
  return str(args.path) ?? str(args.file_path) ?? str(args.file)
}

export function countLines(text: string): number {
  if (text === "")
    return 0
  const trimmed = text.endsWith("\n")
    ? text.slice(0, -1)
    : text
  return trimmed.split("\n").length
}

export function readArgs(ctx: ToolContext): ReadArgs | null {
  const args = argsOf(ctx)
  const path = args === null
    ? null
    : pathOf(args)
  if (path === null)
    return null
  return {
    path,
    offset: num(args?.offset),
    limit: num(args?.limit),
  }
}

export function writeArgs(ctx: ToolContext): WriteArgs | null {
  const args = argsOf(ctx)
  const content = args === null
    ? null
    : str(args.content)
  if (args === null || content === null)
    return null
  return {
    path: pathOf(args),
    content,
  }
}

/** 剥离 read 正文尾部的续读提示 */
export function splitReadText(raw: string): { text: string, notice: string | null } {
  const text = normalizeNewlines(raw).trimEnd()
  const match = READ_NOTICE.exec(text)
  if (match === null)
    return { text, notice: null }
  return {
    text: text.slice(0, match.index).trimEnd(),
    notice: match[1] ?? "",
  }
}

export function detailsOf(details: unknown): Record<string, unknown> | null {
  if (details === null || typeof details !== "object" || Array.isArray(details))
    return null
  return details as Record<string, unknown>
}

/** 把 details.truncation 折算成一行提示 */
export function truncationNote(details: unknown): string | null {
  const truncation = detailsOf(details)?.truncation
  if (truncation === null || typeof truncation !== "object")
    return null
  const record = truncation as { truncated?: unknown, outputLines?: unknown, totalLines?: unknown }
  if (record.truncated !== true)
    return null
  if (typeof record.outputLines !== "number" || typeof record.totalLines !== "number")
    return "输出已截断"
  return `显示 ${record.outputLines} 行 / 共 ${record.totalLines} 行`
}
