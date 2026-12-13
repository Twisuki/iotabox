export interface ToolCall {
  id: string
  name: string
  arguments?: unknown
}

export type StreamEvent
  = | { type: "text_start" | "thinking_start", contentIndex: number }
    | { type: "text_delta" | "thinking_delta" | "toolcall_delta", contentIndex: number, delta: string }
    | { type: "text_end" | "thinking_end", contentIndex: number, content: string }
    | { type: "toolcall_start", contentIndex: number, id: string, toolName: string }
    | { type: "toolcall_end", contentIndex: number, toolCall: ToolCall }

export interface ContentPart {
  type: string
  text?: string
  thinking?: string
  id?: string
  name?: string
  arguments?: unknown
}

export interface AgentMessage {
  role: string
  content?: ContentPart[]
  toolCallId?: string
  isError?: boolean
  stopReason?: string
  errorMessage?: string
  /** 工具执行耗时, 仅 toolResult 消息携带 */
  durationMs?: number
}

export interface AgentUsage {
  input?: number
  output?: number
  cacheRead?: number
  cacheWrite?: number
  totalTokens?: number
}

export interface ModelInfo {
  id: string
  name?: string
  provider?: string
  reasoning?: boolean
}

export interface AgentCommand {
  name: string
  description?: string
  source?: string
}

export interface UiRequest {
  id: string
  method: string
  title?: string
  message?: string
  options?: string[]
  placeholder?: string
  prefill?: string
  timeout?: number
}

export interface RpcResponse {
  type: "response"
  id?: string
  command: string
  success: boolean
  data?: unknown
  error?: string
}

export type RpcRecord
  = | RpcResponse
    | { type: "message_start" | "message_end", message: AgentMessage }
    | { type: "message_update", usage?: AgentUsage, assistantMessageEvent: StreamEvent }
    | { type: "tool_execution_start", toolCallId: string, toolName: string, args?: unknown }
    | { type: "tool_execution_update", toolCallId: string, partialResult?: unknown }
    | { type: "tool_execution_end", toolCallId: string, toolName: string, result?: unknown, isError?: boolean, durationMs?: number }
    | { type: "agent_start" | "agent_end" | "turn_start" | "turn_end" }
    | { type: "compaction_start", reason?: string }
    | { type: "compaction_end", reason?: string, aborted?: boolean, errorMessage?: string }
    | { type: "agent_settled", aborted?: boolean }
    | { type: "queue_update", steering?: string[], followUp?: string[] }
    | { type: "thinking_level_changed", level?: string }
    | { type: "session_info_changed", name?: string }
    | UiRequest & { type: "extension_ui_request" }
    | { type: "malformed", line: string }

export function isResponse(record: RpcRecord): record is RpcResponse {
  return record.type === "response"
}

export function isUiRequest(record: RpcRecord): record is UiRequest & { type: "extension_ui_request" } {
  return record.type === "extension_ui_request" && typeof (record as UiRequest).id === "string"
}
