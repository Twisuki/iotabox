import type { AgentClientHandlers } from "../client"
import type { AgentMessage } from "../protocol"
import type { SessionState } from "./runtime"
import type { LiveSession } from "./state"
import { createBridge } from "@iotabox/bridge"
import { ContextError } from "@iotabox/types"
import { log } from "@/logger"
import { releaseTasks } from "@/runtime/tasks"
import { toItems } from "../chat"
import { AgentClient } from "../client"
import { dispatch, toAgentEvent } from "./events"
import { writeIndex } from "./index-file"
import { DEFAULT_APPEND_PROMPT, DIALOG_METHODS, resolvePaths, spawnArgs, writePromptFile } from "./paths"
import { loadRuntime, refreshStats } from "./runtime"
import { live, publish, pushNotice, scheduleFlush, setStatus, store } from "./state"

const bridge = createBridge()

const MAX_PROCESSES = 4

const ATTACH_PROBE_MS = 5000

export async function start(session: LiveSession, resume: boolean, retried = false): Promise<void> {
  const target = await resolvePaths()
  const settings = await bridge.host.settings()
  const promptPath = await writePromptFile(settings.agent?.appendPrompt ?? DEFAULT_APPEND_PROMPT)

  await bridge.fs.mkdir(target.workspace, { recursive: true })

  const env: Record<string, string> = {
    IOTABOX_AGENT_SESSION: session.id,
    IOTABOX_AGENT_TOKEN: session.token,
  }
  if (target.bridge !== "")
    env.IOTABOX_BRIDGE_URL = target.bridge

  const handlers: AgentClientHandlers = {
    onRecord: (record) => {
      session.lastActiveAt = Date.now()

      if (record.type === "agent_start")
        setStatus(session, "running")
      if (record.type === "agent_settled") {
        setStatus(session, "idle")
        void refreshStats(session)
        void writeIndex()
      }
      if (record.type === "compaction_end")
        void refreshStats(session)
      if (record.type === "queue_update")
        store().setQueue(session.id, { steering: record.steering ?? [], followUp: record.followUp ?? [] })

      session.transcript.apply(record)
      dispatch(session, toAgentEvent(record))
      scheduleFlush(session)
    },
    onUiRequest: (request) => {
      if (!DIALOG_METHODS.has(request.method))
        return
      store().pushRequest({ ...request, sessionId: session.id })
    },
    onStderr: line => log.debug(`agent ${session.id} stderr`, line),
    onExit: (payload) => {
      session.client = null
      if (session.status !== "stopped")
        pushNotice(session, "error", `pi 进程退出 (code ${payload.code})`)
      for (const line of payload.stderrTail.slice(-5))
        session.transcript.notice("warn", line)
      store().setItems(session.id, session.transcript.snapshot())
      store().setQueue(session.id, { steering: [], followUp: [] })
      setStatus(session, "stopped")
      dispatch(session, { type: "stopped" })
      void writeIndex()
    },
  }

  let client = await AgentClient.attach(session.id, handlers)
  const takeover = client !== null

  if (client === null) {
    client = await AgentClient.start({
      id: session.id,
      cwd: session.cwd,
      args: spawnArgs(target, session, promptPath, resume),
      env,
    }, handlers)
  }

  session.client = client
  session.status = "idle"

  try {
    if (takeover)
      await client.command("get_state", {}, ATTACH_PROBE_MS)
    await prepare(session, client, resume || takeover)
  }
  catch (error) {
    session.client = null
    await client.dispose().catch(() => undefined)
    if (takeover && !retried)
      return start(session, resume, true)
    throw error
  }

  publish(session)
  void writeIndex()
}

export async function prepare(session: LiveSession, client: AgentClient, resume: boolean): Promise<void> {
  const state = await client.command<SessionState>("get_state")
  if (state.sessionFile !== undefined)
    session.sessionFile = state.sessionFile
  if (state.model?.id !== undefined) {
    session.model = state.model.provider === undefined
      ? state.model.id
      : `${state.model.provider}/${state.model.id}`
  }

  session.status = state.isStreaming === true
    ? "running"
    : "idle"
  store().setRuntime(session.id, { thinking: state.thinkingLevel ?? null })
  void loadRuntime(session)

  if (!resume)
    return

  try {
    const payload = await client.command<{ messages?: AgentMessage[] }>("get_messages")
    session.transcript.reset(toItems(payload.messages ?? []))
    store().setItems(session.id, session.transcript.snapshot())
  }
  catch {
    pushNotice(session, "warn", "历史恢复失败, 会话已重新开始")
  }
}

export function aliveCount(): number {
  let count = 0
  for (const session of live.values()) {
    if (session.client !== null && session.client.alive)
      count += 1
  }
  return count
}

export async function recycleIdle(): Promise<boolean> {
  let oldest: LiveSession | null = null

  for (const session of live.values()) {
    if (session.client === null || session.status === "running" || session.subscribers.size > 0)
      continue
    if (oldest === null || session.lastActiveAt < oldest.lastActiveAt)
      oldest = session
  }

  if (oldest === null)
    return false

  await closeProcess(oldest)
  return true
}

export async function closeProcess(session: LiveSession): Promise<void> {
  if (session.client !== null) {
    const client = session.client
    session.client = null
    session.status = "stopped"
    await client.dispose()
    publish(session)
  }

  dispatch(session, { type: "stopped" })
  releaseTasks(`agent-session:${session.id}`)

  if (session.ephemeral) {
    live.delete(session.id)
    store().removeSession(session.id)
    return
  }

  void writeIndex()
}

export async function ensureProcess(session: LiveSession): Promise<AgentClient> {
  if (session.client !== null && session.client.alive)
    return session.client

  while (aliveCount() >= MAX_PROCESSES) {
    if (!await recycleIdle())
      throw new ContextError("EUNAVAILABLE", "agent 进程数已达上限")
  }

  session.starting = true
  setStatus(session, "starting")

  try {
    await start(session, !session.ephemeral && session.sessionFile !== null)
  }
  finally {
    session.starting = false
  }

  if (session.client === null)
    throw new ContextError("EUNAVAILABLE", "agent 会话启动失败")

  return session.client
}
