import type { AgentClient } from "../client"
import { reloadHistory } from "./history"
import { writeIndex } from "./index-file"
import { exists } from "./paths"
import { closeProcess, ensureProcess, start } from "./process"
import { loadRuntime, refreshStats } from "./runtime"
import { DEFAULT_TITLE, findLive, live, publish, pushNotice, setStatus, store, TITLE_LIMIT } from "./state"

const COMPACT_TIMEOUT_MS = 5 * 60 * 1000

interface QueueData {
  steering?: string[]
  followUp?: string[]
}

const queueChains = new Map<string, Promise<unknown>>()

function queueLock<T>(sessionId: string, task: () => Promise<T>): Promise<T> {
  const previous = queueChains.get(sessionId) ?? Promise.resolve()
  const run = previous.then(task, task)
  queueChains.set(sessionId, run.then(() => undefined, () => undefined))
  return run
}

async function restoreFollowUp(client: AgentClient, followUp: readonly string[]): Promise<void> {
  for (const item of followUp)
    await client.command("follow_up", { message: item })
}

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

/** 重启会话对应的 pi 进程, 保留历史; 进程退出后以 resume 重新拉起并恢复历史 */
export async function restartSession(id: string | null = store().activeId): Promise<void> {
  const session = findLive(id)
  if (session === null || session.ephemeral)
    return

  const resume = session.sessionFile !== null && await exists(session.sessionFile)

  await closeProcess(session)

  session.starting = true
  setStatus(session, "starting")

  try {
    await start(session, resume)
  }
  catch (error) {
    pushNotice(session, "error", error instanceof Error
      ? error.message
      : String(error))
    setStatus(session, "stopped")
    throw error
  }
  finally {
    session.starting = false
  }
}

/** 发送一条用户消息; 运行中并入 pi 的 steering 队列, 多次输入合并成一条 */
export async function sendMessage(text: string): Promise<void> {
  const session = findLive(store().activeId)
  if (session === null || session.client === null)
    return

  const trimmed = text.trim()
  if (trimmed === "")
    return

  if (session.status !== "running") {
    await session.client.command("prompt", { message: trimmed })
  }
  else {
    await queueLock(session.id, async () => {
      const client = session.client
      if (client === null)
        return

      const before = await client.command<QueueData>("clear_queue")
      const steering = before.steering ?? []
      const followUp = before.followUp ?? []
      const running = session.status === "running"

      if (steering.length > 0) {
        const merged = [...steering, trimmed].join("\n")
        await client.command(running
          ? "steer"
          : "prompt", { message: merged })
      }
      else {
        await client.command("prompt", {
          message: trimmed,
          ...(running
            ? { streamingBehavior: "steer" }
            : {}),
        })
      }

      await restoreFollowUp(client, followUp)
    })
  }

  if (session.title !== DEFAULT_TITLE)
    return

  session.title = trimmed.length > TITLE_LIMIT
    ? `${trimmed.slice(0, TITLE_LIMIT)}...`
    : trimmed
  publish(session)
  void session.client.command("set_session_name", { name: session.title }).catch(() => undefined)
  void writeIndex()
}

/** 撤回 pi 队列里的 steering 文本, followUp 原样恢复 */
export async function takeQueuedMessage(): Promise<string | null> {
  const session = findLive(store().activeId)
  if (session === null || session.client === null)
    return null

  return queueLock(session.id, async () => {
    const client = session.client
    if (client === null)
      return null

    const before = await client.command<QueueData>("clear_queue")
    const steering = before.steering ?? []
    await restoreFollowUp(client, before.followUp ?? [])
    return steering.length === 0
      ? null
      : steering.join("\n")
  })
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
