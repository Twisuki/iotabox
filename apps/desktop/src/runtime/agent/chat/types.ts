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
