import type { AgentAccess, AgentEvent, AgentSessionStatus, AgentStartOptions } from "@iotabox/types"
import type { AgentClient } from "../client"
import type { AgentSessionView } from "@/stores/agent"
import { useAgentStore } from "@/stores/agent"
import { Transcript } from "../chat"

export const DEFAULT_TITLE = "新会话"
export const KEEP_SESSIONS = 100
export const TITLE_LIMIT = 24
export const FLUSH_INTERVAL_MS = 60

export interface StoredSession {
  id: string
  title: string
  cwd: string
  sessionFile: string | null
  model: string | null
  createdAt: number
  lastActiveAt: number
}

export interface SessionIndex {
  version: number
  sessions: StoredSession[]
}

export interface LiveSession {
  id: string
  cwd: string
  title: string
  model: string | null
  sessionFile: string | null
  createdAt: number
  lastActiveAt: number
  status: AgentSessionStatus
  starting: boolean
  owner: { instanceId: string, pluginId: string } | null
  token: string
  access: AgentAccess
  ephemeral: boolean
  subscribers: Set<(event: AgentEvent) => void>
  client: AgentClient | null
  transcript: Transcript
  timer: number | null
}

export interface AgentPaths {
  agent: string
  sessions: string
  workspace: string
  prompt: string
  index: string
  extension: string
  bridge: string
}

export const live = new Map<string, LiveSession>()

export function store() {
  return useAgentStore.getState()
}

export function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function viewOf(session: LiveSession): AgentSessionView {
  return {
    id: session.id,
    title: session.title,
    cwd: session.cwd,
    model: session.model,
    status: session.status,
    lastActiveAt: session.lastActiveAt,
    owned: session.owner !== null,
  }
}

export function publish(session: LiveSession): void {
  store().upsertSession(viewOf(session))
}

export function setStatus(session: LiveSession, status: AgentSessionStatus): void {
  session.status = status
  publish(session)
}

export function scheduleFlush(session: LiveSession): void {
  if (session.timer !== null)
    return

  session.timer = window.setTimeout(() => {
    session.timer = null
    store().setItems(session.id, session.transcript.snapshot())
  }, FLUSH_INTERVAL_MS)
}

export function pushNotice(session: LiveSession, level: "info" | "warn" | "error", text: string): void {
  session.transcript.notice(level, text)
  store().setItems(session.id, session.transcript.snapshot())
}

export function findLive(id: string | null): LiveSession | null {
  if (id === null)
    return null
  return live.get(id) ?? null
}

/** 恢复会话索引并探测 pi */
export function createLive(owner: LiveSession["owner"], access: AgentAccess, opts: AgentStartOptions, cwd: string, ephemeral: boolean): LiveSession {
  const now = Date.now()

  return {
    id: createId(),
    cwd,
    title: opts.title ?? (ephemeral ? "临时会话" : DEFAULT_TITLE),
    model: opts.model ?? null,
    sessionFile: null,
    createdAt: now,
    lastActiveAt: now,
    status: "idle",
    starting: false,
    owner,
    token: createId(),
    access,
    ephemeral,
    subscribers: new Set(),
    client: null,
    transcript: new Transcript(),
    timer: null,
  }
}

/** 插件侧: 创建持久会话 */
