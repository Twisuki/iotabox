import type { ContentPart } from "../protocol"
import type { ToolResult } from "./types"

// eslint-disable-next-line no-control-regex, regexp/no-obscure-range
const ANSI_PATTERN = /\x1B\[[\d;?]*[ -/]*[@-~]/g

/** 剥 ANSI 转义序列 */
export function stripAnsi(text: string): string {
  return text.replace(ANSI_PATTERN, "")
}

export function stringify(value: unknown): string {
  if (value === undefined)
    return ""
  if (typeof value === "string")
    return value
  try {
    return JSON.stringify(value, null, 2)
  }
  catch {
    return String(value)
  }
}

export function textOfContent(content: unknown): string {
  if (typeof content === "string")
    return content
  if (Array.isArray(content))
    return content.map(item => textOfContent(item)).join("\n")
  if (content !== null && typeof content === "object") {
    const part = content as ContentPart
    if (part.type === "text")
      return part.text ?? ""
    if (part.type === "image")
      return "[图片]"
  }
  return ""
}

/** 解析工具参数原文, 只接受对象 */
export function parseArgs(raw: string): unknown {
  if (raw.trim() === "")
    return null
  try {
    const value: unknown = JSON.parse(raw)
    if (value === null || typeof value !== "object" || Array.isArray(value))
      return null
    return value
  }
  catch {
    return null
  }
}

/** 归一化 pi 的工具结果载荷, 兼容 { content, details } 与内容块数组 */
export function normalizeResult(payload: unknown, isError = false): ToolResult {
  if (payload !== null && typeof payload === "object" && !Array.isArray(payload)) {
    const record = payload as { content?: unknown, details?: unknown, isError?: unknown }
    return {
      text: stripAnsi(textOfContent(record.content)),
      details: record.details,
      isError: isError || record.isError === true,
    }
  }

  return {
    text: stripAnsi(textOfContent(payload)),
    details: undefined,
    isError,
  }
}
