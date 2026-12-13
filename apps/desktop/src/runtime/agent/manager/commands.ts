import { reloadHistory } from "./history"
import { writeIndex } from "./index-file"
import { closeProcess, ensureProcess } from "./process"
import { loadRuntime, refreshStats } from "./runtime"
import { DEFAULT_TITLE, findLive, live, publish, store, TITLE_LIMIT } from "./state"

const COMPACT_TIMEOUT_MS = 5 * 60 * 1000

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
