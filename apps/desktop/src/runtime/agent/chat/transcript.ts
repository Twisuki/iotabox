import type { AgentMessage, RpcRecord, StreamEvent } from "../protocol"
import type { ChatItem, ChatMessage, ChatNotice, ChatPart, ToolPart } from "./types"
import { messageError, partsOf } from "./items"
import { normalizeResult, parseArgs, stringify } from "./tool"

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
          if (record.args !== undefined) {
            part.rawArgs = stringify(record.args)
            part.args = parseArgs(part.rawArgs)
          }
          part.phase = "running"
          part.startedAt = Date.now()
        }
        break
      }
      case "tool_execution_update": {
        const part = this.toolByCall(record.toolCallId)
        if (part !== undefined)
          part.partial = normalizeResult(record.partialResult)
        break
      }
      case "tool_execution_end": {
        const part = this.toolByCall(record.toolCallId)
        if (part !== undefined) {
          part.result = normalizeResult(record.result, record.isError === true)
          part.partial = null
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
          args: null,
          rawArgs: "",
          result: null,
          partial: null,
          phase: "streaming",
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
          part.rawArgs += event.delta
        break
      }
      case "toolcall_end": {
        const part = entry.parts[event.contentIndex]
        if (part !== undefined && part.kind === "tool") {
          part.callId = event.toolCall.id
          part.name = event.toolCall.name
          part.rawArgs = stringify(event.toolCall.arguments)
          part.args = parseArgs(part.rawArgs)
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
