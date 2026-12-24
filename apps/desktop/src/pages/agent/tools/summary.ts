import type { Meta, Summary, ToolContext } from "./types"
import { firstLine, formatDuration } from "./format"

const TARGET_KEYS = [
  "path",
  "file_path",
  "file",
  "command",
  "pattern",
  "query",
  "name",
  "id",
  "url",
]
const TARGET_MAX = 80
const DURATION_VISIBLE_MS = 1000

function targetOf(ctx: ToolContext): string | null {
  if (ctx.args === null || typeof ctx.args !== "object" || Array.isArray(ctx.args))
    return null

  const args = ctx.args as Record<string, unknown>
  for (const key of TARGET_KEYS) {
    const value = args[key]
    if (typeof value === "string" && value.trim() !== "")
      return firstLine(value, TARGET_MAX)
    if (typeof value === "number")
      return String(value)
  }
  return null
}

/** 通用摘要: 工具原名, 首个标量参数, 耗时按阈值显示 */
export function genericSummary(ctx: ToolContext): Summary {
  const meta: Meta[] = []
  if (ctx.phase === "streaming") {
    meta.push({ text: "参数生成中" })
  }
  else if (ctx.phase === "running" && ctx.elapsed !== null) {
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

  if (ctx.result?.isError === true)
    meta.push({ text: "失败", tone: "danger" })

  return {
    icon: "plugin.tool",
    title: ctx.name,
    target: ctx.phase === "streaming"
      ? null
      : targetOf(ctx),
    meta,
  }
}
