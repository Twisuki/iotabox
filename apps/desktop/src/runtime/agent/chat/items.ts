import type { AgentMessage } from "../protocol"
import type { ChatItem, ChatPart, ToolPart } from "./types"
import { normalizeResult, parseArgs, stringify } from "./tool"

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
      const rawArgs = stringify(block.arguments)
      parts.push({
        id: block.id ?? id,
        kind: "tool",
        callId: block.id ?? "",
        name: block.name ?? "",
        args: parseArgs(rawArgs),
        rawArgs,
        result: null,
        partial: null,
        phase: "running",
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
        part.result = normalizeResult(message, message.isError === true)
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
        text: normalizeResult(message, message.isError === true).text,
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
