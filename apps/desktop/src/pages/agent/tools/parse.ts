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

export interface EditItem {
  oldText: string
  newText: string
}

export interface EditArgs {
  path: string | null
  edits: EditItem[]
}

export interface ShellArgs {
  command: string
  timeout: number | null
}

export type DiffKind = "add" | "del" | "context" | "skip"

export interface DiffEntry {
  kind: DiffKind
  line: number | null
  text: string
}

export interface ShellStatus {
  kind: "exit" | "timeout" | "aborted" | "terminated" | null
  exitCode: number | null
  seconds: number | null
  notice: string | null
}

export interface ListLine {
  lead: string | null
  index: string | null
  text: string
  muted: boolean
}

export interface GrepArgs {
  pattern: string
  path: string | null
  glob: string | null
}

export interface FindArgs {
  pattern: string
  path: string | null
}

export interface ListArgs {
  path: string | null
}

export interface ArgRow {
  key: string
  value: string
}

const READ_NOTICE = /\s*\[((?:Showing lines|Line \d+ is|\d+ more lines in file)[^\]]*)\]\s*$/
const EXIT_LINE = /(?:^|\n)Command exited with code (-?\d+)\s*$/
const TIMEOUT_LINE = /(?:^|\n)Command timed out after ([\d.]+) seconds\s*$/
const ABORTED_LINE = /(?:^|\n)Command aborted\s*$/
const TERMINATED_LINE = /(?:^|\n)Command terminated without an exit code\s*$/
const TRUNCATED_LINE = /(?:^|\n)\[((?:Showing last|Showing lines)[^\]]*)\]\s*$/
const BRACKET_NOTICE = /\n*\[([^\]]*)\]\s*$/
const GREP_MATCH_LINE = /^(.+?):(\d+): (.*)$/
const GREP_CONTEXT_LINE = /^(.+?)-(\d+)- (.*)$/
const EMPTY_SENTINELS = new Set([
  "No matches found",
  "No files found matching pattern",
  "(empty directory)",
])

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

function toEditItem(value: unknown): EditItem | null {
  if (value === null || typeof value !== "object")
    return null
  const record = value as { oldText?: unknown, newText?: unknown }
  if (typeof record.oldText !== "string" || typeof record.newText !== "string")
    return null
  return { oldText: record.oldText, newText: record.newText }
}

export function editArgs(ctx: ToolContext): EditArgs | null {
  const args = argsOf(ctx)
  if (args === null || !Array.isArray(args.edits))
    return null
  const edits: EditItem[] = []
  for (const entry of args.edits) {
    const item = toEditItem(entry)
    if (item === null)
      return null
    edits.push(item)
  }
  if (edits.length === 0)
    return null
  return {
    path: pathOf(args),
    edits,
  }
}

export function shellArgs(ctx: ToolContext): ShellArgs | null {
  const args = argsOf(ctx)
  const command = args === null
    ? null
    : str(args.command)
  if (args === null || command === null)
    return null
  return {
    command,
    timeout: num(args.timeout),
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

/** 解析 pi 的展示型 diff 行: `+12 text`, `-12 text`, ` 12 text`, ` ...` */
export function parseDiff(diff: string): DiffEntry[] {
  return normalizeNewlines(diff).split("\n").map((raw): DiffEntry => {
    const sign = raw.charAt(0)
    if (sign !== "+" && sign !== "-" && sign !== " ")
      return { kind: "context", line: null, text: raw }

    const kind: DiffKind = sign === "+"
      ? "add"
      : sign === "-"
        ? "del"
        : "context"
    const rest = raw.slice(1)
    const match = /^ *(\d+)(?: |$)/.exec(rest)
    if (match === null) {
      const text = rest.trim()
      return {
        kind: text === "..."
          ? "skip"
          : kind,
        line: null,
        text,
      }
    }
    return {
      kind,
      line: Number(match[1]),
      text: rest.slice(match[0].length),
    }
  })
}

export function diffStats(diff: string): { added: number, deleted: number } {
  let added = 0
  let deleted = 0
  for (const line of normalizeNewlines(diff).split("\n")) {
    if (line.startsWith("+"))
      added += 1
    else if (line.startsWith("-"))
      deleted += 1
  }
  return { added, deleted }
}

export function editStats(edits: EditItem[]): { added: number, deleted: number } {
  let added = 0
  let deleted = 0
  for (const item of edits) {
    added += countLines(item.newText)
    deleted += countLines(item.oldText)
  }
  return { added, deleted }
}

export function editsToDiff(edits: EditItem[]): DiffEntry[] {
  const entries: DiffEntry[] = []
  for (const item of edits) {
    if (entries.length > 0)
      entries.push({ kind: "skip", line: null, text: "..." })
    for (const line of normalizeNewlines(item.oldText).split("\n"))
      entries.push({ kind: "del", line: null, text: line })
    for (const line of normalizeNewlines(item.newText).split("\n"))
      entries.push({ kind: "add", line: null, text: line })
  }
  return entries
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

/** 剥离命令输出尾部的状态行与截断提示 */
export function splitShellText(raw: string): { text: string, status: ShellStatus } {
  let text = normalizeNewlines(raw).trimEnd()
  const status: ShellStatus = {
    kind: null,
    exitCode: null,
    seconds: null,
    notice: null,
  }

  for (let round = 0; round < 4; round++) {
    const exit = EXIT_LINE.exec(text)
    if (exit !== null) {
      status.kind = "exit"
      status.exitCode = Number(exit[1])
      text = text.slice(0, exit.index).trimEnd()
      continue
    }

    const timeout = TIMEOUT_LINE.exec(text)
    if (timeout !== null) {
      status.kind = "timeout"
      status.seconds = Number(timeout[1])
      text = text.slice(0, timeout.index).trimEnd()
      continue
    }

    const aborted = ABORTED_LINE.exec(text)
    if (aborted !== null) {
      status.kind = "aborted"
      text = text.slice(0, aborted.index).trimEnd()
      continue
    }

    const terminated = TERMINATED_LINE.exec(text)
    if (terminated !== null) {
      status.kind = "terminated"
      text = text.slice(0, terminated.index).trimEnd()
      continue
    }

    const truncated = TRUNCATED_LINE.exec(text)
    if (truncated !== null) {
      status.notice = truncated[1] ?? null
      text = text.slice(0, truncated.index).trimEnd()
      continue
    }

    break
  }

  return {
    text: text === "(no output)"
      ? ""
      : text,
    status,
  }
}

/** 剥离搜索类结果尾部的 `[...]` 提示块 */
export function splitTrailingNotice(raw: string): { text: string, notice: string | null } {
  const text = normalizeNewlines(raw).trimEnd()
  const match = BRACKET_NOTICE.exec(text)
  if (match === null)
    return { text, notice: null }
  return {
    text: text.slice(0, match.index).trimEnd(),
    notice: match[1]?.trim() ?? "",
  }
}

export function isEmptyResult(text: string): boolean {
  const trimmed = text.trim()
  return trimmed === "" || EMPTY_SENTINELS.has(trimmed)
}

export function grepArgs(ctx: ToolContext): GrepArgs | null {
  const args = argsOf(ctx)
  const pattern = args === null
    ? null
    : str(args.pattern)
  if (args === null || pattern === null)
    return null
  return {
    pattern,
    path: pathOf(args),
    glob: str(args.glob),
  }
}

export function findArgs(ctx: ToolContext): FindArgs | null {
  const args = argsOf(ctx)
  const pattern = args === null
    ? null
    : str(args.pattern)
  if (args === null || pattern === null)
    return null
  return {
    pattern,
    path: pathOf(args),
  }
}

export function lsArgs(ctx: ToolContext): ListArgs {
  const args = argsOf(ctx)
  return {
    path: args === null
      ? null
      : pathOf(args),
  }
}

/** 解析 grep 输出: 命中行为 `file:line: text`, 上下文行为 `file-line- text` */
export function grepLines(text: string): ListLine[] {
  return normalizeNewlines(text).split("\n").map((raw): ListLine => {
    const match = GREP_MATCH_LINE.exec(raw)
    if (match !== null) {
      return {
        lead: match[1] ?? null,
        index: match[2] ?? null,
        text: match[3] ?? "",
        muted: false,
      }
    }

    const context = GREP_CONTEXT_LINE.exec(raw)
    if (context !== null) {
      return {
        lead: context[1] ?? null,
        index: context[2] ?? null,
        text: context[3] ?? "",
        muted: true,
      }
    }

    return {
      lead: null,
      index: null,
      text: raw,
      muted: false,
    }
  })
}

/** 一行一条的纯行列表 */
export function plainLines(text: string): ListLine[] {
  return normalizeNewlines(text).split("\n").map((raw): ListLine => ({
    lead: null,
    index: null,
    text: raw,
    muted: false,
  }))
}

/** JSON 文本美化, 解析失败原样返回 */
export function prettyJson(text: string): string {
  const trimmed = text.trim()
  if (!trimmed.startsWith("{") && !trimmed.startsWith("["))
    return text
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2)
  }
  catch {
    return text
  }
}

export function argRows(args: Record<string, unknown> | null): ArgRow[] {
  if (args === null)
    return []
  const rows: ArgRow[] = []
  for (const [key, value] of Object.entries(args)) {
    if (value === undefined || value === null)
      continue
    rows.push({
      key,
      value: typeof value === "string"
        ? value
        : JSON.stringify(value),
    })
  }
  return rows
}
