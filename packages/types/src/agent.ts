export type AgentAccess = "read" | "write" | "exec"

export type AgentSessionStatus = "starting" | "idle" | "running" | "stopped"

export interface AgentCwd {
  base: "workspace" | "data" | "cwd" | "abs"
  path?: string
}

export interface AgentStartOptions {
  cwd?: AgentCwd
  title?: string
  model?: string
  thinking?: string
  prompt?: string
}

export interface AgentPromptOptions {
  streamingBehavior?: "steer" | "followUp"
}

export type AgentEvent
  = | { type: "delta", block: "text" | "thinking", delta: string }
    | { type: "message" }
    | { type: "tool", phase: "start" | "end", callId: string, name: string, isError: boolean }
    | { type: "settled", aborted: boolean }
    | { type: "stopped" }
    | { type: "error", code: string, message: string }

export interface AgentSessionHandle {
  readonly id: string
  readonly cwd: string
  readonly access: AgentAccess
  readonly status: AgentSessionStatus
  prompt: (text: string, opts?: AgentPromptOptions) => Promise<"started" | "queued" | "handled">
  steer: (text: string) => Promise<void>
  abort: () => Promise<void>
  stop: () => Promise<void>
  messages: () => Promise<unknown[]>
  on: (cb: (event: AgentEvent) => void) => () => void
  focus: () => Promise<void>
}

export interface AgentSessionInfo {
  id: string
  title: string
  cwd: string
  access: AgentAccess
  status: AgentSessionStatus
  createdAt: number
  lastActiveAt: number
}

export interface AgentRunResult {
  text: string
  stopped: "settled" | "aborted" | "failed"
}

export interface AgentApi {
  start: (opts?: AgentStartOptions) => Promise<AgentSessionHandle>
  run: (opts: AgentStartOptions & { prompt: string }) => Promise<AgentRunResult>
  list: () => Promise<AgentSessionInfo[]>
}
