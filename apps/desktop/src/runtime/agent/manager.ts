import type { AgentAccess, AgentEvent, AgentPromptOptions, AgentRunResult, AgentSessionHandle, AgentSessionInfo, AgentStartOptions } from "@iotabox/types"
import type { AgentClientHandlers } from "./client"
import type { AgentCommand, AgentMessage, ModelInfo, RpcRecord } from "./protocol"
import type { AgentSessionStatus, AgentSessionView, AgentUsage } from "@/stores/agent"
import { createBridge } from "@iotabox/bridge"
import { ContextError } from "@iotabox/types"
import { log } from "@/logger"
import { releaseTasks } from "@/runtime/tasks"
import { useAgentStore } from "@/stores/agent"
import { toItems, Transcript } from "./chat"
import { AgentClient } from "./client"
import { probePi } from "./probe"

const bridge = createBridge()

const INDEX_VERSION = 1
const DEFAULT_TITLE = "新会话"
const DEFAULT_APPEND_PROMPT = "You are running inside the iotabox toolbox; the current working directory is your workspace."
const TITLE_LIMIT = 24
const FLUSH_INTERVAL_MS = 60
const KEEP_SESSIONS = 100
const IDLE_TIMEOUT_MS = 5 * 60 * 1000
const SWEEP_INTERVAL_MS = 60 * 1000
const MAX_PROCESSES = 4
const COMPACT_TIMEOUT_MS = 5 * 60 * 1000
const BRIDGE_TOOLS = [
  "iotabox_plugins",
  "iotabox_instances",
  "iotabox_start_instance",
  "iotabox_stop_instance",
  "iotabox_notify",
  "iotabox_guide",
  "iotabox_plugin_template",
  "iotabox_plugin_build",
  "iotabox_plugin_install",
  "iotabox_set_plugin",
  "iotabox_remove_plugin",
  "iotabox_rescan_plugins",
  "iotabox_tabs",
  "iotabox_focus_tab",
  "iotabox_close_tab",
  "iotabox_task_create",
  "iotabox_task_update",
  "iotabox_task_finish",
  "iotabox_toast",
  "iotabox_launch",
  "iotabox_store_get",
  "iotabox_store_set",
]
const TOOLSETS: Record<AgentAccess, string[]> = {
  read: ["read", "ls", "grep", "find"],
  write: [
    "read",
    "ls",
    "grep",
    "find",
    "edit",
    "write",
  ],
  exec: [
    "read",
    "ls",
    "grep",
    "find",
    "edit",
    "write",
    "bash",
  ],
}
const DIALOG_METHODS = new Set(["select", "confirm", "input", "editor"])

interface StoredSession {
  id: string
  title: string
  cwd: string
  sessionFile: string | null
  model: string | null
  createdAt: number
  lastActiveAt: number
}

interface SessionIndex {
  version: number
  sessions: StoredSession[]
}

interface LiveSession {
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

interface AgentPaths {
  agent: string
  sessions: string
  workspace: string
  prompt: string
  index: string
  extension: string
  bridge: string
}

const live = new Map<string, LiveSession>()
let indexLoaded = false
let cachedPaths: AgentPaths | null = null
let promptWritten = ""

function store() {
  return useAgentStore.getState()
}

function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

async function resolvePaths(): Promise<AgentPaths> {
  if (cachedPaths !== null)
    return cachedPaths

  const host = await bridge.host.paths()
  const port = await bridge.agent.bridgePort().catch(() => 0)
  cachedPaths = {
    agent: host.agent,
    sessions: `${host.agent}/sessions`,
    workspace: `${host.agent}/workspace`,
    prompt: `${host.agent}/prompt.txt`,
    index: `${host.agent}/index.json`,
    extension: host.extension,
    bridge: port === 0
      ? ""
      : `http://127.0.0.1:${port}/rpc`,
  }
  return cachedPaths
}

async function exists(path: string): Promise<boolean> {
  return bridge.fs.stat(path).then(() => true, () => false)
}

async function readIndex(): Promise<StoredSession[]> {
  const target = await resolvePaths()

  try {
    const parsed = JSON.parse(await bridge.fs.readText(target.index)) as SessionIndex
    return Array.isArray(parsed.sessions)
      ? parsed.sessions
      : []
  }
  catch {
    return []
  }
}

async function writeIndex(): Promise<void> {
  const target = await resolvePaths()
  const sessions: StoredSession[] = [
    ...live.values(),
  ]
    .sort((left, right) => right.lastActiveAt - left.lastActiveAt)
    .slice(0, KEEP_SESSIONS)
    .map(item => ({
      id: item.id,
      title: item.title,
      cwd: item.cwd,
      sessionFile: item.sessionFile,
      model: item.model,
      createdAt: item.createdAt,
      lastActiveAt: item.lastActiveAt,
    }))

  const payload: SessionIndex = { version: INDEX_VERSION, sessions }

  try {
    await bridge.fs.writeText(target.index, JSON.stringify(payload, null, 2))
  }
  catch (error) {
    log.warn("write agent index failed", error)
  }
}

function viewOf(session: LiveSession): AgentSessionView {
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

function publish(session: LiveSession): void {
  store().upsertSession(viewOf(session))
}

function setStatus(session: LiveSession, status: AgentSessionStatus): void {
  session.status = status
  publish(session)
}

function scheduleFlush(session: LiveSession): void {
  if (session.timer !== null)
    return

  session.timer = window.setTimeout(() => {
    session.timer = null
    store().setItems(session.id, session.transcript.snapshot())
  }, FLUSH_INTERVAL_MS)
}

function pushNotice(session: LiveSession, level: "info" | "warn" | "error", text: string): void {
  session.transcript.notice(level, text)
  store().setItems(session.id, session.transcript.snapshot())
}

async function writePromptFile(appendPrompt: string): Promise<string | null> {
  const text = appendPrompt.trim()
  if (text === "")
    return null

  const target = await resolvePaths()
  if (promptWritten !== text) {
    await bridge.fs.writeText(target.prompt, `${text}\n`)
    promptWritten = text
  }
  return target.prompt
}

function spawnArgs(target: AgentPaths, session: LiveSession, promptPath: string | null, resume: boolean): string[] {
  const args = [
    "--mode",
    "rpc",
    "--session-dir",
    target.sessions,
  ]

  if (session.ephemeral)
    args.push("--no-session")
  else if (resume && session.sessionFile !== null)
    args.push("--session", session.sessionFile)

  if (session.owner !== null) {
    args.push("--tools", [
      ...TOOLSETS[session.access],
      ...BRIDGE_TOOLS,
    ].join(","))
  }

  if (target.extension !== "")
    args.push("--extension", target.extension)
  if (promptPath !== null)
    args.push("--append-system-prompt", promptPath)
  if (session.title !== DEFAULT_TITLE)
    args.push("--name", session.title)

  return args
}

const ATTACH_PROBE_MS = 5000

async function start(session: LiveSession, resume: boolean, retried = false): Promise<void> {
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

async function prepare(session: LiveSession, client: AgentClient, resume: boolean): Promise<void> {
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

interface SessionState {
  sessionFile?: string
  thinkingLevel?: string
  model?: { id?: string, provider?: string }
  autoCompactionEnabled?: boolean
  isStreaming?: boolean
}

interface SessionStats {
  cost?: number
  contextUsage?: {
    tokens: number | null
    contextWindow: number
    percent: number | null
  }
}

function usageOf(stats: SessionStats): AgentUsage | null {
  const context = stats.contextUsage
  if (context === undefined)
    return null

  return {
    // 压缩刚结束时 pi 还拿不到新的上下文数, 按 0 处理, 下一轮会恢复
    percent: context.percent === null
      ? 0
      : Math.round(context.percent),
    tokens: context.tokens ?? 0,
    contextWindow: context.contextWindow,
    cost: stats.cost ?? 0,
  }
}

/** 拉取 token 与花费统计, 没有可用上下文时保留上一次的值 */
async function refreshStats(session: LiveSession): Promise<void> {
  const client = session.client
  if (client === null)
    return

  try {
    const stats = await client.command<SessionStats>("get_session_stats")
    const usage = usageOf(stats)
    if (usage !== null)
      store().setRuntime(session.id, { usage })
  }
  catch {
  }
}

async function loadRuntime(session: LiveSession): Promise<void> {
  const client = session.client
  if (client === null)
    return

  const [models, levels, commands, state, stats] = await Promise.all([
    client.command<{ models?: ModelInfo[] }>("get_available_models").catch(() => ({ models: [] })),
    client.command<{ levels?: string[] }>("get_available_thinking_levels").catch(() => ({ levels: [] })),
    client.command<{ commands?: AgentCommand[] }>("get_commands").catch(() => ({ commands: [] })),
    client.command<SessionState>("get_state").catch((): SessionState => ({})),
    client.command<SessionStats>("get_session_stats").catch((): SessionStats => ({})),
  ])

  const current = store().runtime[session.id]
  const autoRetry = current?.autoRetry ?? true
  void client.command("set_auto_retry", { enabled: autoRetry }).catch(() => undefined)

  store().setRuntime(session.id, {
    models: models.models ?? [],
    levels: levels.levels ?? [],
    commands: commands.commands ?? [],
    thinking: state.thinkingLevel ?? null,
    usage: usageOf(stats),
    autoCompaction: state.autoCompactionEnabled ?? true,
    autoRetry,
  })
}

function aliveCount(): number {
  let count = 0
  for (const session of live.values()) {
    if (session.client !== null && session.client.alive)
      count += 1
  }
  return count
}

async function recycleIdle(): Promise<boolean> {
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

async function closeProcess(session: LiveSession): Promise<void> {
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

async function ensureProcess(session: LiveSession): Promise<AgentClient> {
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

async function promptSession(session: LiveSession, text: string, opts?: AgentPromptOptions): Promise<"started" | "queued" | "handled"> {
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

function handleOf(session: LiveSession): AgentSessionHandle {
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

async function resolveCwd(opts: AgentStartOptions): Promise<string> {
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

function createLive(owner: LiveSession["owner"], access: AgentAccess, opts: AgentStartOptions, cwd: string, ephemeral: boolean): LiveSession {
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

async function reloadHistory(session: LiveSession, client: AgentClient): Promise<void> {
  const state = await client.command<{ sessionFile?: string }>("get_state")
  if (state.sessionFile !== undefined)
    session.sessionFile = state.sessionFile

  try {
    const payload = await client.command<{ messages?: AgentMessage[] }>("get_messages")
    session.transcript.reset(toItems(payload.messages ?? []))
    store().setItems(session.id, session.transcript.snapshot())
  }
  catch {
    pushNotice(session, "warn", "刷新历史失败")
  }

  publish(session)
  void writeIndex()
}

async function forkAt(session: LiveSession, client: AgentClient, userIndex: number): Promise<string> {
  const payload = await client.command<{ messages?: Array<{ entryId: string, text: string }> }>("get_fork_messages")
  const entry = payload.messages?.[userIndex]
  if (entry === undefined)
    throw new ContextError("ENOENT", `找不到第 ${userIndex + 1} 条用户消息`)

  const result = await client.command<{ cancelled?: boolean }>("fork", { entryId: entry.entryId })
  if (result.cancelled === true)
    throw new ContextError("EUNAVAILABLE", "分叉被扩展取消")

  await reloadHistory(session, client)
  return entry.text
}

/** 从某条用户消息重新生成: 先分叉, 再用同样的内容重提 */
export async function regenerateFrom(userIndex: number): Promise<void> {
  const session = findLive(store().activeId)
  if (session === null)
    return

  const client = await ensureProcess(session)
  const text = await forkAt(session, client, userIndex)
  await promptSession(session, text)
}

/** 修改用户消息: 先分叉, 再用新内容重提 */
export async function editUserMessage(userIndex: number, text: string): Promise<void> {
  const session = findLive(store().activeId)
  if (session === null)
    return

  const client = await ensureProcess(session)
  await forkAt(session, client, userIndex)
  await promptSession(session, text)
}

/** 复制会话标题: 去掉已有的 (n) 后缀后重新编号 */
function copyTitle(sessions: LiveSession[], title: string): string {
  const base = title.replace(/\(\d+\)$/u, "").trim() || DEFAULT_TITLE
  const taken = new Set(sessions.map(item => item.title))
  let sequence = 1
  while (taken.has(`${base}(${sequence})`))
    sequence += 1
  return `${base}(${sequence})`
}

/** 登记一份已落盘的会话文件, 作为未启动的新条目 */
function registerCopy(source: LiveSession, sessionFile: string): LiveSession {
  const now = Date.now()
  const session: LiveSession = {
    id: createId(),
    cwd: source.cwd,
    title: copyTitle([
      ...live.values(),
    ], source.title),
    model: source.model,
    sessionFile,
    createdAt: now,
    lastActiveAt: now,
    status: "stopped",
    starting: false,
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
  store().setItems(session.id, [])
  publish(session)
  return session
}

/** 让 pi 生成一份新会话文件, 切回原会话后把新文件登记成独立条目 */
async function duplicateSession(session: LiveSession, mutate: (client: AgentClient) => Promise<void>): Promise<string> {
  if (session.ephemeral)
    throw new ContextError("EPERM", "临时会话不能复制")

  const client = await ensureProcess(session)
  const before = await client.command<{ sessionFile?: string }>("get_state")
  const originalFile = before.sessionFile ?? session.sessionFile
  if (originalFile === null || originalFile === undefined)
    throw new ContextError("EUNAVAILABLE", "会话还没有落盘, 无法复制")

  await mutate(client)

  const after = await client.command<{ sessionFile?: string }>("get_state")
  const copyFile = after.sessionFile
  if (copyFile === undefined || copyFile === originalFile)
    throw new ContextError("EUNAVAILABLE", "没有生成新的会话文件")

  const switched = await client.command<{ cancelled?: boolean }>("switch_session", { sessionPath: originalFile })
  if (switched.cancelled === true) {
    await reloadHistory(session, client)
    pushNotice(session, "warn", "切换回原会话被取消, 已改为在当前窗口继续")
    return session.id
  }

  await reloadHistory(session, client)

  const copy = registerCopy(session, copyFile)
  void writeIndex()
  return copy.id
}

/** 克隆当前会话的当前分支, 生成一条新的会话条目 */
export async function cloneSession(id: string | null = store().activeId): Promise<void> {
  const session = findLive(id)
  if (session === null)
    return

  await duplicateSession(session, async (client) => {
    const result = await client.command<{ cancelled?: boolean }>("clone")
    if (result.cancelled === true)
      throw new ContextError("EUNAVAILABLE", "克隆被扩展取消")
  })
}

/** 从某条用户消息分叉到新会话, 并切过去 */
export async function forkSession(userIndex: number): Promise<void> {
  const session = findLive(store().activeId)
  if (session === null)
    return

  const copyId = await duplicateSession(session, async (client) => {
    const payload = await client.command<{ messages?: Array<{ entryId: string }> }>("get_fork_messages")
    const entry = payload.messages?.[userIndex]
    if (entry === undefined)
      throw new ContextError("ENOENT", `找不到第 ${userIndex + 1} 条用户消息`)

    const result = await client.command<{ cancelled?: boolean }>("fork", { entryId: entry.entryId })
    if (result.cancelled === true)
      throw new ContextError("EUNAVAILABLE", "分叉被扩展取消")
  })

  if (copyId !== session.id)
    await focusSession(copyId)
}

/** 导出当前会话为 HTML 并用默认程序打开 */
export async function exportSession(id: string | null = store().activeId): Promise<void> {
  const session = findLive(id)
  if (session === null)
    return

  const target = await resolvePaths()
  await bridge.fs.mkdir(`${target.agent}/exports`, { recursive: true })

  const client = await ensureProcess(session)
  const outputPath = `${target.agent}/exports/${session.id}-${Date.now()}.html`
  const payload = await client.command<{ path?: string }>("export_html", { outputPath })
  await bridge.host.openPath(payload.path ?? outputPath)
}

/** 把插件会话接管为宿主会话, 之后不再随实例终止 */
export function takeoverSession(id: string | null = store().activeId): void {
  const session = findLive(id)
  if (session === null || session.owner === null)
    return

  session.owner = null
  session.access = "exec"
  publish(session)
  void writeIndex()
}

/** 宿主侧: 聚焦到某个会话 */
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

function sweep(): void {
  const now = Date.now()

  for (const session of live.values()) {
    if (session.client === null || session.status === "running" || session.subscribers.size > 0)
      continue
    if (session.ephemeral)
      continue
    if (now - session.lastActiveAt < IDLE_TIMEOUT_MS)
      continue
    if (store().activeId === session.id)
      continue

    void closeProcess(session)
  }
}

let sweeper: ReturnType<typeof setInterval> | null = null

function startAgentLifecycle(): void {
  if (sweeper !== null)
    return
  sweeper = setInterval(sweep, SWEEP_INTERVAL_MS)
}

function toAgentEvent(record: RpcRecord): AgentEvent | null {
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

function dispatch(session: LiveSession, event: AgentEvent | null): void {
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

function findLive(id: string | null): LiveSession | null {
  if (id === null)
    return null
  return live.get(id) ?? null
}

/** 恢复会话索引并探测 pi */
export async function initializeAgent(): Promise<void> {
  if (indexLoaded)
    return

  indexLoaded = true
  const [probe, stored] = await Promise.all([
    probePi(),
    readIndex(),
  ])
  store().setProbe(probe)

  for (const entry of stored.slice(0, KEEP_SESSIONS)) {
    live.set(entry.id, {
      ...entry,
      starting: false,
      status: "stopped",
      owner: null,
      token: "",
      access: "exec",
      ephemeral: false,
      subscribers: new Set(),
      client: null,
      transcript: new Transcript(),
      timer: null,
    })
  }

  store().setSessions([
    ...live.values(),
  ]
    .map(viewOf)
    .sort((left, right) => right.lastActiveAt - left.lastActiveAt))

  startAgentLifecycle()
}

/** 重新探测 pi */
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
export async function refreshRuntime(): Promise<void> {
  const session = findLive(store().activeId)
  if (session === null)
    return
  await loadRuntime(session)
}

/** 关闭全部会话进程, 保留会话记录 (凭据等配置变更后调用) */
export async function closeAllProcesses(): Promise<void> {
  for (const session of [
    ...live.values(),
  ]) {
    if (session.client !== null)
      await closeProcess(session)
  }
}

/** 关闭会话进程, 保留历史 */
export async function closeSession(id: string): Promise<void> {
  const session = findLive(id)
  if (session === null || session.client === null)
    return

  const client = session.client
  session.client = null
  session.status = "stopped"
  await client.dispose()
  publish(session)
  void writeIndex()
}

/** 发送一条用户消息, 运行中按插话投递 */
export async function sendMessage(text: string): Promise<void> {
  const session = findLive(store().activeId)
  if (session === null || session.client === null)
    return

  const trimmed = text.trim()
  if (trimmed === "")
    return

  const payload: Record<string, unknown> = { message: trimmed }
  if (session.status === "running")
    payload.streamingBehavior = "steer"

  await session.client.command("prompt", payload)

  if (session.title !== DEFAULT_TITLE)
    return

  session.title = trimmed.length > TITLE_LIMIT
    ? `${trimmed.slice(0, TITLE_LIMIT)}...`
    : trimmed
  publish(session)
  void session.client.command("set_session_name", { name: session.title }).catch(() => undefined)
  void writeIndex()
}

/** 重命名当前会话, 同步到 pi 的会话名与索引 */
export async function renameSession(title: string): Promise<void> {
  const session = findLive(store().activeId)
  const next = title.trim()

  if (session === null || next === "" || next === session.title)
    return

  session.title = next
  publish(session)

  if (session.client !== null)
    await session.client.command("set_session_name", { name: next }).catch(() => undefined)

  void writeIndex()
}

/** 切换当前会话的模型 */
export async function setModel(provider: string, modelId: string): Promise<void> {
  const session = findLive(store().activeId)
  if (session?.client === null || session?.client === undefined)
    return

  await session.client.command("set_model", { provider, modelId })
  session.model = `${provider}/${modelId}`
  publish(session)
  await loadRuntime(session)
  await writeIndex()
}

/** 压缩当前会话的上下文 */
export async function compactSession(): Promise<void> {
  const session = findLive(store().activeId)
  if (session === null)
    return

  const client = await ensureProcess(session)
  await client.command("compact", {}, COMPACT_TIMEOUT_MS)
  await reloadHistory(session, client)
  await refreshStats(session)
}

/** 开关自动压缩 */
export async function setAutoCompaction(enabled: boolean): Promise<void> {
  const session = findLive(store().activeId)
  if (session === null)
    return

  const client = await ensureProcess(session)
  await client.command("set_auto_compaction", { enabled })
  store().setRuntime(session.id, { autoCompaction: enabled })
}

/** 开关自动重试 */
export async function setAutoRetry(enabled: boolean): Promise<void> {
  const session = findLive(store().activeId)
  if (session === null)
    return

  const client = await ensureProcess(session)
  await client.command("set_auto_retry", { enabled })
  store().setRuntime(session.id, { autoRetry: enabled })
}

/** 切换当前会话的思考档位 */
export async function setThinkingLevel(level: string): Promise<void> {
  const session = findLive(store().activeId)
  if (session?.client === null || session?.client === undefined)
    return

  await session.client.command("set_thinking_level", { level })
  store().setRuntime(session.id, { thinking: level })
}

/** 中断当前生成 */
export async function interruptSession(): Promise<void> {
  const session = findLive(store().activeId)
  if (session?.client === null || session?.client === undefined)
    return
  await session.client.command("abort").catch(() => undefined)
}

/** 应答 pi 扩展弹出的对话框 */
export async function answerUiRequest(requestId: string, body: Record<string, unknown>): Promise<void> {
  const request = store().requests.find(item => item.id === requestId)
  store().removeRequest(requestId)

  if (request === undefined)
    return

  live.get(request.sessionId)?.client?.answer(requestId, body)
}

/** 取消 pi 扩展弹出的对话框 */
export async function cancelUiRequest(requestId: string): Promise<void> {
  await answerUiRequest(requestId, { cancelled: true })
}
