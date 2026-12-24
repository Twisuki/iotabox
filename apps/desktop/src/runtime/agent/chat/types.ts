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

/** 工具执行结果, 保留 pi 上报的结构化详情 */
export interface ToolResult {
  /** 纯文本正文, 已剥 ANSI 与图片占位 */
  text: string
  /** 工具自报的结构化详情, 形状未知, 读取需防御 */
  details: unknown
  isError: boolean
}

export type ToolPhase = "streaming" | "running" | "done"

export interface ToolPart {
  id: string
  kind: "tool"
  callId: string
  name: string
  /** 解析成功的参数对象, 解析失败为 null */
  args: unknown
  /** 参数原文, 流式阶段是半截 JSON */
  rawArgs: string
  result: ToolResult | null
  /** 运行中的实时结果, 结束清空 */
  partial: ToolResult | null
  phase: ToolPhase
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
