import type { ChatItem } from "@/runtime/agent/chat"
import type { PiProbe } from "@/runtime/agent/probe"
import type { AgentCommand, ModelInfo, UiRequest } from "@/runtime/agent/protocol"
import { create } from "zustand"

export type AgentSessionStatus = "starting" | "idle" | "running" | "stopped"

export type AgentUiRequest = UiRequest & { sessionId: string }

export interface AgentUsage {
  /** 上下文占用百分比, 0 到 100 */
  percent: number
  /** 当前上下文 token 数 */
  tokens: number
  /** 模型上下文窗口 */
  contextWindow: number
  /** 会话累计花费, 美元 */
  cost: number
}

export interface AgentRuntime {
  models: ModelInfo[]
  levels: string[]
  commands: AgentCommand[]
  thinking: string | null
  usage: AgentUsage | null
  autoCompaction: boolean
  autoRetry: boolean
}

export interface AgentQueue {
  steering: string[]
  followUp: string[]
}

export interface AgentSessionView {
  id: string
  title: string
  cwd: string
  model: string | null
  status: AgentSessionStatus
  lastActiveAt: number
  owned: boolean
}

interface AgentStore {
  probe: PiProbe | null
  sessions: AgentSessionView[]
  activeId: string | null
  items: Record<string, ChatItem[]>
  runtime: Record<string, AgentRuntime>
  queues: Record<string, AgentQueue>
  requests: AgentUiRequest[]
  expandThinking: boolean
  expandTools: boolean
  setProbe: (probe: PiProbe | null) => void
  setExpand: (patch: { thinking?: boolean, tools?: boolean }) => void
  setSessions: (sessions: AgentSessionView[]) => void
  upsertSession: (session: AgentSessionView) => void
  setActive: (id: string | null) => void
  setItems: (id: string, items: ChatItem[]) => void
  setRuntime: (id: string, patch: Partial<AgentRuntime>) => void
  setQueue: (id: string, queue: AgentQueue) => void
  removeSession: (id: string) => void
  pushRequest: (request: AgentUiRequest) => void
  removeRequest: (id: string) => void
}

export const useAgentStore = create<AgentStore>(set => ({
  probe: null,
  sessions: [],
  activeId: null,
  items: {},
  runtime: {},
  queues: {},
  requests: [],
  expandThinking: false,
  expandTools: false,

  setProbe: probe => set({ probe }),

  setExpand: patch => set(state => ({
    expandThinking: patch.thinking ?? state.expandThinking,
    expandTools: patch.tools ?? state.expandTools,
  })),

  setSessions: sessions => set({ sessions }),

  upsertSession: session => set((state) => {
    const exists = state.sessions.some(item => item.id === session.id)
    return {
      sessions: exists
        ? state.sessions.map(item => (item.id === session.id
            ? session
            : item))
        : [session, ...state.sessions],
    }
  }),

  setActive: activeId => set({ activeId }),

  setItems: (id, items) => set(state => ({
    items: { ...state.items, [id]: items },
  })),

  setRuntime: (id, patch) => set(state => ({
    runtime: {
      ...state.runtime,
      [id]: {
        models: [],
        levels: [],
        commands: [],
        thinking: null,
        usage: null,
        autoCompaction: true,
        autoRetry: true,
        ...state.runtime[id],
        ...patch,
      },
    },
  })),

  setQueue: (id, queue) => set(state => ({
    queues: { ...state.queues, [id]: queue },
  })),

  removeSession: id => set((state) => {
    const queues = { ...state.queues }
    delete queues[id]
    return {
      sessions: state.sessions.filter(item => item.id !== id),
      activeId: state.activeId === id
        ? null
        : state.activeId,
      queues,
    }
  }),

  pushRequest: request => set(state => ({
    requests: state.requests.some(item => item.id === request.id)
      ? state.requests
      : [...state.requests, request],
  })),

  removeRequest: id => set(state => ({
    requests: state.requests.filter(item => item.id !== id),
  })),
}))
