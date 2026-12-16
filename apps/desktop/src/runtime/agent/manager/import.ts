import type { LiveSession } from "./state"
import { createBridge } from "@iotabox/bridge"
import { ContextError } from "@iotabox/types"
import { Transcript } from "../chat"
import { writeIndex } from "./index-file"
import { exists, resolvePaths } from "./paths"
import { openSession } from "./sessions"
import { createId, live, publish, store, TITLE_LIMIT } from "./state"

interface ImportedSession {
  cwd: string | null
  title: string | null
}

const IMPORT_TITLE = "导入会话"

const bridge = createBridge()

function messageText(content: unknown): string | null {
  if (typeof content === "string")
    return content
  if (!Array.isArray(content))
    return null

  const parts: string[] = []
  for (const part of content) {
    if (typeof part !== "object" || part === null)
      continue
    const record = part as Record<string, unknown>
    if (record.type === "text" && typeof record.text === "string")
      parts.push(record.text)
  }
  return parts.length === 0
    ? null
    : parts.join(" ")
}

/** 解析 pi 会话文件: 首行必须是 session 头, 标题取会话名或首条用户消息 */
function parseSessionFile(text: string): ImportedSession | null {
  const lines = text.split(/\r?\n/u).filter(line => line.trim() !== "")
  const firstLine = lines[0]
  if (firstLine === undefined)
    return null

  let header: unknown
  try {
    header = JSON.parse(firstLine)
  }
  catch {
    return null
  }
  if (typeof header !== "object" || header === null)
    return null

  const head = header as Record<string, unknown>
  if (head.type !== "session")
    return null

  const cwd = typeof head.cwd === "string" && head.cwd !== ""
    ? head.cwd
    : null
  let name: string | null = null
  let firstMessage: string | null = null

  for (const line of lines.slice(1)) {
    let entry: unknown
    try {
      entry = JSON.parse(line)
    }
    catch {
      continue
    }
    if (typeof entry !== "object" || entry === null)
      continue

    const record = entry as Record<string, unknown>
    if (record.type === "session_info" && typeof record.name === "string") {
      const trimmed = record.name.trim()
      if (trimmed !== "")
        name = trimmed
      continue
    }

    if (firstMessage !== null || record.type !== "message")
      continue
    const message = record.message
    if (typeof message !== "object" || message === null)
      continue

    const msg = message as Record<string, unknown>
    if (msg.role !== "user")
      continue
    const value = messageText(msg.content)?.trim() ?? ""
    if (value !== "") {
      firstMessage = value.length > TITLE_LIMIT
        ? `${value.slice(0, TITLE_LIMIT)}...`
        : value
    }
  }

  return {
    cwd,
    title: name ?? firstMessage,
  }
}

/** 导入 pi 会话: 复制成宿主的克隆文件后登记为新条目并打开 */
export async function importSession(file: string): Promise<void> {
  if (!/\.jsonl$/iu.test(file))
    throw new ContextError("EINVAL", "请选择 .jsonl 格式的 pi 会话文件")

  const text = await bridge.fs.readText(file).catch(() => {
    throw new ContextError("ENOENT", `无法读取会话文件: ${file}`)
  })
  const parsed = parseSessionFile(text)
  if (parsed === null)
    throw new ContextError("EINVAL", "不是有效的 pi 会话文件")

  const target = await resolvePaths()
  await bridge.fs.mkdir(target.sessions, { recursive: true })

  const fileName = `${new Date().toISOString().replace(/[:.]/gu, "-")}_${createId()}.jsonl`
  const sessionFile = `${target.sessions.replace(/[\\/]+$/u, "")}/${fileName}`
  await bridge.fs.copy(file, sessionFile)

  const cwd = parsed.cwd !== null && await exists(parsed.cwd)
    ? parsed.cwd
    : target.workspace
  const now = Date.now()
  const session: LiveSession = {
    id: createId(),
    cwd,
    title: parsed.title ?? IMPORT_TITLE,
    model: null,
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
  void writeIndex()

  await openSession(session.id)
}
