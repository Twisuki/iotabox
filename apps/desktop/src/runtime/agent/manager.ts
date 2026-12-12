import type { AgentCommand, AgentMessage, ModelInfo } from "./protocol"
import type { AgentSessionStatus, AgentSessionView } from "@/stores/agent"
import { createBridge } from "@iotabox/bridge"
import { log } from "@/logger"
import { useAgentStore } from "@/stores/agent"
import { toItems, Transcript } from "./chat"
import { AgentClient } from "./client"
import { probePi } from "./probe"

const bridge = createBridge()

const INDEX_VERSION = 1
const DEFAULT_TITLE = "新会话"
const DEFAULT_APPEND_PROMPT = "你在 iotabox 工具箱中运行, cwd 即工作目录."
const TITLE_LIMIT = 24
const FLUSH_INTERVAL_MS = 60
const KEEP_SESSIONS = 100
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
  cachedPaths = {
    agent: host.agent,
    sessions: `${host.agent}/sessions`,
    workspace: `${host.agent}/workspace`,
    prompt: `${host.agent}/prompt.txt`,
    index: `${host.agent}/index.json`,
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

  if (resume && session.sessionFile !== null)
    args.push("--session", session.sessionFile)
  if (promptPath !== null)
    args.push("--append-system-prompt", promptPath)
  if (session.title !== DEFAULT_TITLE)
    args.push("--name", session.title)

  return args
}

async function start(session: LiveSession, resume: boolean): Promise<void> {
  const target = await resolvePaths()
  const settings = await bridge.host.settings()
  const promptPath = await writePromptFile(settings.agent?.appendPrompt ?? DEFAULT_APPEND_PROMPT)

  await bridge.fs.mkdir(target.workspace, { recursive: true })

  const client = await AgentClient.start({
    id: session.id,
    cwd: session.cwd,
    args: spawnArgs(target, session, promptPath, resume),
  }, {
    onRecord: (record) => {
      session.lastActiveAt = Date.now()

      if (record.type === "agent_start")
        setStatus(session, "running")
      if (record.type === "agent_settled") {
        setStatus(session, "idle")
        void writeIndex()
      }

      session.transcript.apply(record)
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
      void writeIndex()
    },
  })

  session.client = client
  session.status = "idle"

  try {
    await prepare(session, client, resume)
  }
  catch (error) {
    session.client = null
    await client.dispose().catch(() => undefined)
    throw error
  }

  publish(session)
  void writeIndex()
}

async function prepare(session: LiveSession, client: AgentClient, resume: boolean): Promise<void> {
  const state = await client.command<{
    sessionFile?: string
    thinkingLevel?: string
    model?: { id?: string, provider?: string }
  }>("get_state")
  if (state.sessionFile !== undefined)
    session.sessionFile = state.sessionFile
  if (state.model?.id !== undefined) {
    session.model = state.model.provider === undefined
      ? state.model.id
      : `${state.model.provider}/${state.model.id}`
  }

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

async function loadRuntime(session: LiveSession): Promise<void> {
  const client = session.client
  if (client === null)
    return

  const [models, levels, commands, state] = await Promise.all([
    client.command<{ models?: ModelInfo[] }>("get_available_models").catch(() => ({ models: [] })),
    client.command<{ levels?: string[] }>("get_available_thinking_levels").catch(() => ({ levels: [] })),
    client.command<{ commands?: AgentCommand[] }>("get_commands").catch(() => ({ commands: [] })),
    client.command<{ thinkingLevel?: string }>("get_state").catch(() => ({ thinkingLevel: undefined })),
  ])

  store().setRuntime(session.id, {
    models: models.models ?? [],
    levels: levels.levels ?? [],
    commands: commands.commands ?? [],
    thinking: state.thinkingLevel ?? null,
  })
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
