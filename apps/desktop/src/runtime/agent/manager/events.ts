import type { AgentEvent } from "@iotabox/types"
import type { RpcRecord } from "../protocol"
import type { LiveSession } from "./state"
import { log } from "@/logger"

export function toAgentEvent(record: RpcRecord): AgentEvent | null {
  if (record.type === "message_update") {
    const event = record.assistantMessageEvent as { type?: string, delta?: string } | undefined
    if (event?.type === "text_delta")
      return { type: "delta", block: "text", delta: event.delta ?? "" }
    if (event?.type === "thinking_delta")
      return { type: "delta", block: "thinking", delta: event.delta ?? "" }
    return null
  }

  if (record.type === "message_end")
    return { type: "message" }

  if (record.type === "tool_execution_start") {
    return {
      type: "tool",
      phase: "start",
      callId: String(record.toolCallId ?? ""),
      name: String(record.toolName ?? ""),
      isError: false,
    }
  }

  if (record.type === "tool_execution_end") {
    return {
      type: "tool",
      phase: "end",
      callId: String(record.toolCallId ?? ""),
      name: String(record.toolName ?? ""),
      isError: record.isError === true,
    }
  }

  if (record.type === "agent_settled")
    return { type: "settled", aborted: record.aborted === true }

  return null
}

export function dispatch(session: LiveSession, event: AgentEvent | null): void {
  if (event === null)
    return

  for (const cb of session.subscribers) {
    try {
      cb(event)
    }
    catch (error) {
      log.warn("agent subscriber failed", error)
    }
  }
}
