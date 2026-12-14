import type { AgentMessage, ContentPart } from "../protocol"
import type { ChatItem, ChatPart, ToolPart } from "./types"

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

export function partsOf(message: AgentMessage, prefix: string): ChatPart[] {
  const parts: ChatPart[] = []

  for (const [index, block] of (message.content ?? []).entries()) {
    const id = `${prefix}:${index}`

    if (block.type === "text") {
      parts.push({ id, kind: "text", text: block.text ?? "" })
    }
    else if (block.type === "thinking") {
      parts.push({ id, kind: "thinking", text: block.thinking ?? "" })
    }
    else if (block.type === "toolCall") {
      parts.push({
        id: block.id ?? id,
        kind: "tool",
        callId: block.id ?? "",
        name: block.name ?? "",
        args: stringify(block.arguments),
        result: null,
        phase: "running",
        isError: false,
        startedAt: null,
        durationMs: null,
      })
    }
  }

  return parts
}

export function messageError(message: AgentMessage): string | null {
  if (message.stopReason === "error")
    return message.errorMessage ?? "模型返回错误"
  if (message.stopReason === "aborted")
    return "已中断"
  return null
}

/** 把 pi 的历史消息转换成展示用条目 */
export function toItems(messages: AgentMessage[]): ChatItem[] {
  const items: ChatItem[] = []
  const tools = new Map<string, ToolPart>()

  for (const [index, message] of messages.entries()) {
    if (message.role === "toolResult") {
      const part = tools.get(message.toolCallId ?? "")
      if (part !== undefined) {
        part.result = textOfContent(message.content)
        part.isError = message.isError === true
        part.phase = "done"
        part.durationMs = message.durationMs ?? null
        continue
      }
      items.push({
        kind: "notice",
        id: `history-${index}`,
        level: message.isError === true
          ? "error"
          : "info",
        text: textOfContent(message.content),
      })
      continue
    }

    if (message.role !== "user" && message.role !== "assistant")
      continue

    const parts = partsOf(message, `history-${index}`)
    for (const part of parts) {
      if (part.kind === "tool")
        tools.set(part.callId, part)
    }

    items.push({
      kind: "message",
      id: `history-${index}`,
      role: message.role,
      parts,
      pending: false,
      error: messageError(message),
    })
  }

  return items
}
