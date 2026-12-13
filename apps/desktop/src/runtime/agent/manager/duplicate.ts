import type { AgentClient } from "../client"
import type { LiveSession } from "./state"
import { createBridge } from "@iotabox/bridge"
import { ContextError } from "@iotabox/types"
import { Transcript } from "../chat"
import { reloadHistory } from "./history"
import { writeIndex } from "./index-file"
import { resolvePaths } from "./paths"
import { ensureProcess } from "./process"
import { focusSession, promptSession } from "./sessions"
import { createId, DEFAULT_TITLE, findLive, live, publish, pushNotice, store } from "./state"

const bridge = createBridge()

export async function forkAt(session: LiveSession, client: AgentClient, userIndex: number): Promise<string> {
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
export function copyTitle(sessions: LiveSession[], title: string): string {
  const base = title.replace(/\(\d+\)$/u, "").trim() || DEFAULT_TITLE
  const taken = new Set(sessions.map(item => item.title))
  let sequence = 1
  while (taken.has(`${base}(${sequence})`))
    sequence += 1
  return `${base}(${sequence})`
}

/** 登记一份已落盘的会话文件, 作为未启动的新条目 */
export function registerCopy(source: LiveSession, sessionFile: string): LiveSession {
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
export async function duplicateSession(session: LiveSession, mutate: (client: AgentClient) => Promise<void>): Promise<string> {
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
