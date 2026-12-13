import type { AgentAccess, AgentEvent, AgentPromptOptions, AgentRunResult, AgentSessionHandle, AgentSessionInfo, AgentSessionStatus, AgentStartOptions } from "@iotabox/types"
import type { AgentMessage } from "../protocol"
import type { LiveSession } from "./state"
import { createBridge } from "@iotabox/bridge"
import { ContextError } from "@iotabox/types"
import { Transcript } from "../chat"
import { probePi } from "../probe"
import { writeIndex } from "./index-file"
import { exists, resolvePaths } from "./paths"
import { closeProcess, ensureProcess, start } from "./process"
import { createId, createLive, DEFAULT_TITLE, findLive, live, publish, pushNotice, setStatus, store } from "./state"

const bridge = createBridge()

export async function promptSession(session: LiveSession, text: string, opts?: AgentPromptOptions): Promise<"started" | "queued" | "handled"> {
  const client = await ensureProcess(session)
  const payload: Record<string, unknown> = { message: text }

  if (session.status === "running") {
    if (opts?.streamingBehavior === undefined)
      throw new ContextError("EINVAL", "会话运行中需要指定 streamingBehavior")
    payload.streamingBehavior = opts.streamingBehavior
  }

  const data = await client.command<{ disposition?: string }>("prompt", payload)
  session.lastActiveAt = Date.now()

  const disposition = data.disposition
  if (disposition === "queued" || disposition === "handled")
    return disposition
  return "started"
}

export function handleOf(session: LiveSession): AgentSessionHandle {
  return {
    id: session.id,
    cwd: session.cwd,
    access: session.access,
    status: session.status,
    prompt: (text, opts) => promptSession(session, text, opts),
    steer: text => promptSession(session, text, { streamingBehavior: "steer" }).then(() => undefined),
    abort: async () => {
      await session.client?.command("abort").catch(() => undefined)
    },
    stop: () => closeProcess(session),
    messages: async () => {
      const client = await ensureProcess(session)
      const payload = await client.command<{ messages?: AgentMessage[] }>("get_messages")
      return payload.messages ?? []
    },
    on: (cb) => {
      session.subscribers.add(cb)
      return () => {
        session.subscribers.delete(cb)
      }
    },
    focus: () => focusSession(session.id),
  }
}

export async function resolveCwd(opts: AgentStartOptions): Promise<string> {
  const target = await resolvePaths()
  const base = opts.cwd?.base ?? "workspace"
  const suffix = opts.cwd?.path ?? ""

  if (base === "workspace") {
    return suffix === ""
      ? target.workspace
      : `${target.workspace}/${suffix}`
  }
  if (base === "data") {
    const paths = await bridge.host.paths()
    return suffix === ""
      ? paths.data
      : `${paths.data}/${suffix}`
  }
  if (base === "cwd")
    throw new ContextError("EUNAVAILABLE", "插件实例没有工作目录")
  if (suffix === "")
    throw new ContextError("EINVAL", "abs 需要 path")
  return suffix
}

export async function startAgentSession(owner: { instanceId: string, pluginId: string }, access: AgentAccess, opts: AgentStartOptions): Promise<AgentSessionHandle> {
  const cwd = await resolveCwd(opts)
  const session = createLive(owner, access, opts, cwd, false)

  live.set(session.id, session)
  publish(session)

  await ensureProcess(session)
  void writeIndex()

  if (opts.prompt !== undefined)
    await promptSession(session, opts.prompt)

  return handleOf(session)
}

/** 插件侧: 一次性临时会话 */
export async function runAgentSession(owner: { instanceId: string, pluginId: string }, access: AgentAccess, opts: AgentStartOptions & { prompt: string }): Promise<AgentRunResult> {
  const cwd = await resolveCwd(opts)
  const session = createLive(owner, access, opts, cwd, true)
  const chunks: string[] = []
  let aborted = false

  session.subscribers.add((event) => {
    if (event.type === "settled")
      aborted = event.aborted
    if (event.type === "delta" && event.block === "text")
      chunks.push(event.delta)
  })

  try {
    await ensureProcess(session)
    await promptSession(session, opts.prompt)

    await new Promise<void>((resolve) => {
      if (session.status !== "running") {
        resolve()
        return
      }

      const handler = (event: AgentEvent): void => {
        if (event.type !== "settled" && event.type !== "stopped")
          return
        session.subscribers.delete(handler)
        resolve()
      }
      session.subscribers.add(handler)
    })

    return {
      text: chunks.join("").trim(),
      stopped: aborted ? "aborted" : "settled",
    }
  }
  finally {
    await closeProcess(session)
  }
}

/** 插件侧: 本实例创建的会话 */
export function listAgentSessions(owner: { instanceId: string }): AgentSessionInfo[] {
  return [
    ...live.values(),
  ]
    .filter(session => session.owner?.instanceId === owner.instanceId && !session.ephemeral)
    .map(session => ({
      id: session.id,
      title: session.title,
      cwd: session.cwd,
      access: session.access,
      status: session.status,
      createdAt: session.createdAt,
      lastActiveAt: session.lastActiveAt,
    }))
}

/** 工具通道用: 会话的身份与令牌 */
export function sessionMeta(id: string): { owner: { instanceId: string, pluginId: string } | null, token: string, status: AgentSessionStatus } | null {
  const session = live.get(id)
  if (session === undefined)
    return null
  return { owner: session.owner, token: session.token, status: session.status }
}

export async function focusSession(id: string): Promise<void> {
  const session = findLive(id)
  if (session === null)
    return

  store().setActive(id)
  await openSession(id)
}

/** 实例终止时回收其会话 */
export async function releaseOwnerSessions(instanceId: string): Promise<void> {
  const owned = [
    ...live.values(),
  ].filter(session => session.owner?.instanceId === instanceId)

  for (const session of owned) {
    if (session.client !== null)
      await session.client.command("abort").catch(() => undefined)
    await closeProcess(session)
  }
}

export async function refreshProbe(): Promise<void> {
  store().setProbe(await probePi())
}

/** 新建会话并打开 */
export async function createSession(): Promise<void> {
  const target = await resolvePaths()
  const now = Date.now()

  const session: LiveSession = {
    id: createId(),
    cwd: target.workspace,
    title: DEFAULT_TITLE,
    model: null,
    sessionFile: null,
    createdAt: now,
    lastActiveAt: now,
    status: "starting",
    starting: true,
    owner: null,
    token: "",
    access: "exec",
    ephemeral: false,
    subscribers: new Set(),
    client: null,
    transcript: new Transcript(),
    timer: null,
  }

  live.set(session.id, session)
  store().setActive(session.id)
  store().setItems(session.id, [])
  publish(session)

  try {
    await start(session, false)
  }
  catch (error) {
    pushNotice(session, "error", error instanceof Error
      ? error.message
      : String(error))
    setStatus(session, "stopped")
    throw error
  }
}

/** 切换到已有会话, 需要时重新拉起 pi */
export async function openSession(id: string): Promise<void> {
  const session = findLive(id)
  if (session === null)
    return

  store().setActive(id)

  if (session.starting || (session.client !== null && session.client.alive))
    return

  session.starting = true
  setStatus(session, "starting")

  const resume = session.sessionFile !== null && await exists(session.sessionFile)

  try {
    await start(session, resume)
  }
  catch (error) {
    pushNotice(session, "error", error instanceof Error
      ? error.message
      : String(error))
    setStatus(session, "stopped")
  }
  finally {
    session.starting = false
  }
}

/** 从列表移除会话, 不删除磁盘上的会话文件 */
export async function deleteSession(id: string): Promise<void> {
  const session = findLive(id)
  if (session === null)
    return

  if (session.client !== null) {
    const client = session.client
    session.client = null
    await client.dispose()
  }
  else if (await bridge.agent.alive(session.id).catch(() => false)) {
    await bridge.agent.kill(session.id).catch(() => undefined)
  }

  live.delete(id)
  store().removeSession(id)
  void writeIndex()
}

/** 重新读取模型与命令列表 */
export * from "./sessions"
