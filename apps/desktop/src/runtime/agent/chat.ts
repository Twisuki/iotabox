import type { AgentMessage, ContentPart, RpcRecord, StreamEvent } from "./protocol"

export interface TextPart {
  id: string
  kind: "text"
  text: string
}

export interface ThinkingPart {
  id: string
  kind: "thinking"
  text: string
}

export interface ToolPart {
  id: string
  kind: "tool"
  callId: string
  name: string
  args: string
  result: string | null
  phase: "streaming" | "running" | "done"
  isError: boolean
  /** 开始执行的本地时间戳, 仅实时会话有 */
  startedAt: number | null
  /** 工具自身统计的执行耗时 */
  durationMs: number | null
}

export type ChatPart = TextPart | ThinkingPart | ToolPart

export interface ChatMessage {
  kind: "message"
  id: string
  role: "user" | "assistant"
  parts: ChatPart[]
  pending: boolean
  error: string | null
}

export interface ChatNotice {
  kind: "notice"
  id: string
  level: "info" | "warn" | "error"
  text: string
}

export type ChatItem = ChatMessage | ChatNotice

function stringify(value: unknown): string {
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

function textOfContent(content: unknown): string {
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

function partsOf(message: AgentMessage, prefix: string): ChatPart[] {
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

function messageError(message: AgentMessage): string | null {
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

/** 会话的展示态, 由 RPC 事件归约而来 */
export class Transcript {
  private items: ChatItem[] = []
  private current: ChatMessage | null = null
  private tools = new Map<string, ToolPart>()
  private sequence = 0

  reset(items: ChatItem[] = []): void {
    this.items = items
    this.current = null
    this.tools.clear()
    this.sequence = items.length
  }

  notice(level: ChatNotice["level"], text: string): void {
    this.sequence += 1
    this.items.push({
      kind: "notice",
      id: `notice-${this.sequence}`,
      level,
      text,
    })
  }

  snapshot(): ChatItem[] {
    return this.items.map(item => item.kind === "message"
      ? {
          ...item,
          parts: item.parts.map(part => ({ ...part })),
        }
      : { ...item })
  }

  apply(record: RpcRecord): void {
    switch (record.type) {
      case "message_start":
        this.startMessage(record.message)
        break
      case "message_end":
        this.endMessage(record.message)
        break
      case "message_update":
        this.applyStream(record.assistantMessageEvent)
        break
      case "tool_execution_start": {
        const part = this.toolByCall(record.toolCallId)
        if (part !== undefined) {
          part.args = stringify(record.args)
          part.phase = "running"
          part.startedAt = Date.now()
        }
        break
      }
      case "tool_execution_end": {
        const part = this.toolByCall(record.toolCallId)
        if (part !== undefined) {
          part.result = stringify(record.result)
          part.isError = record.isError === true
          part.phase = "done"
          part.durationMs = record.durationMs
            ?? (part.startedAt === null
              ? null
              : Math.max(0, Date.now() - part.startedAt))
        }
        break
      }
      case "agent_settled":
        this.finish()
        break
      default:
        break
    }
  }

  private startMessage(message: AgentMessage): void {
    if (message.role !== "user" && message.role !== "assistant")
      return

    this.sequence += 1
    const entry: ChatMessage = {
      kind: "message",
      id: `live-${this.sequence}`,
      role: message.role,
      parts: message.role === "assistant"
        ? []
        : partsOf(message, `live-${this.sequence}`),
      pending: message.role === "assistant",
      error: null,
    }
    this.items.push(entry)

    if (message.role === "assistant")
      this.current = entry
  }

  private endMessage(message: AgentMessage): void {
    if (message.role !== "assistant") {
      this.current = null
      return
    }

    const parts = partsOf(message, `live-${this.sequence}`)
    for (const part of parts) {
      if (part.kind === "tool")
        this.tools.set(part.callId, part)
    }

    const error = messageError(message)
    if (this.current === null) {
      this.sequence += 1
      this.items.push({
        kind: "message",
        id: `live-${this.sequence}`,
        role: "assistant",
        parts,
        pending: false,
        error,
      })
    }
    else {
      this.current.parts = parts
      this.current.pending = false
      this.current.error = error
    }

    this.current = null
  }

  private finish(): void {
    if (this.current !== null)
      this.current.pending = false
    this.current = null
  }

  private toolByCall(callId: string): ToolPart | undefined {
    const known = this.tools.get(callId)
    if (known !== undefined)
      return known

    if (this.current === null)
      return undefined

    const found = this.current.parts.find(part => part.kind === "tool" && part.callId === callId)
    if (found !== undefined && found.kind === "tool") {
      this.tools.set(callId, found)
      return found
    }

    return undefined
  }

  private applyStream(event: StreamEvent): void {
    const entry = this.current
    if (entry === null)
      return

    switch (event.type) {
      case "text_start":
        this.setPart(entry, event.contentIndex, { id: "", kind: "text", text: "" })
        break
      case "thinking_start":
        this.setPart(entry, event.contentIndex, { id: "", kind: "thinking", text: "" })
        break
      case "text_delta":
        this.appendText(entry, event.contentIndex, "text", event.delta)
        break
      case "thinking_delta":
        this.appendText(entry, event.contentIndex, "thinking", event.delta)
        break
      case "text_end":
        this.setPart(entry, event.contentIndex, { id: "", kind: "text", text: event.content })
        break
      case "thinking_end":
        this.setPart(entry, event.contentIndex, { id: "", kind: "thinking", text: event.content })
        break
      case "toolcall_start": {
        const part: ToolPart = {
          id: event.id,
          kind: "tool",
          callId: event.id,
          name: event.toolName,
          args: "",
          result: null,
          phase: "streaming",
          isError: false,
          startedAt: null,
          durationMs: null,
        }
        this.setPart(entry, event.contentIndex, part)
        this.tools.set(event.id, part)
        break
      }
      case "toolcall_delta": {
        const part = entry.parts[event.contentIndex]
        if (part !== undefined && part.kind === "tool")
          part.args += event.delta
        break
      }
      case "toolcall_end": {
        const part = entry.parts[event.contentIndex]
        if (part !== undefined && part.kind === "tool") {
          part.callId = event.toolCall.id
          part.name = event.toolCall.name
          part.args = stringify(event.toolCall.arguments)
          part.phase = "running"
          this.tools.set(event.toolCall.id, part)
        }
        break
      }
      default:
        break
    }
  }

  private setPart(entry: ChatMessage, index: number, part: ChatPart): void {
    while (entry.parts.length <= index)
      entry.parts.push({ id: `${entry.id}:${entry.parts.length}`, kind: "text", text: "" })

    if (part.id === "")
      part.id = `${entry.id}:${index}`
    entry.parts[index] = part
  }

  private appendText(entry: ChatMessage, index: number, kind: "text" | "thinking", delta: string): void {
    const existing = entry.parts[index]
    if (existing !== undefined && existing.kind === kind) {
      existing.text += delta
      return
    }
    this.setPart(entry, index, { id: "", kind, text: delta })
  }
}
