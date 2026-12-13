import type { ExecResult } from "@iotabox/types"
import { createBridge } from "@iotabox/bridge"
import { log } from "@/logger"
import { closeAllProcesses } from "./manager"

const bridge = createBridge()

const AUTH_FILE = "auth.json"
const LIST_TIMEOUT_MS = 20000

export interface AgentCredential {
  /** provider id, 与 pi 的 auth.json 键一致 */
  provider: string
  /** 凭据类型, 通常是 key 或 oauth */
  kind: string
}

export interface CredentialSnapshot {
  /** pi 的 agent 目录, 未解析到时为空字符串 */
  dir: string
  entries: AgentCredential[]
  /** 当前能解析出模型列表的 provider, null 表示探测失败 */
  active: string[] | null
}

interface CredentialFile {
  [provider: string]: {
    type?: string
    key?: string
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

async function resolveAgentDir(): Promise<string> {
  const paths = await bridge.host.paths()
  if (paths.piAgent === "")
    throw new Error("无法定位 pi 的 agent 目录")
  return paths.piAgent
}

async function readAuth(): Promise<CredentialFile> {
  const dir = await resolveAgentDir()
  try {
    const raw = await bridge.fs.readText(`${dir}/${AUTH_FILE}`)
    const parsed = JSON.parse(raw) as unknown
    return parsed !== null && typeof parsed === "object"
      ? parsed as CredentialFile
      : {}
  }
  catch {
    return {}
  }
}

async function writeAuth(next: CredentialFile): Promise<void> {
  const dir = await resolveAgentDir()
  await bridge.fs.writeText(`${dir}/${AUTH_FILE}`, `${JSON.stringify(next, null, 2)}\n`)
  await closeAllProcesses()
}

/** 解析 pi --list-models 的 provider 列, 用来判断哪些凭据当前有效 */
export async function probeActiveProviders(): Promise<string[] | null> {
  let result: ExecResult
  try {
    result = await bridge.process.exec("pi", ["--list-models"], { timeout: LIST_TIMEOUT_MS })
  }
  catch (error) {
    log.warn("probe pi models failed", messageOf(error))
    return null
  }

  if (result.code !== 0)
    return null

  const providers = new Set<string>()
  for (const line of result.stdout.split(/\r?\n/u)) {
    const name = line.trim().split(/\s+/u)[0]
    if (name === undefined || name === "" || name === "provider")
      continue
    providers.add(name)
  }
  return [...providers]
}

/** 打开 pi 的 agent 目录 */
export async function openAgentDir(): Promise<void> {
  const dir = await resolveAgentDir()
  await bridge.host.openPath(dir)
}

/** 读取已保存的凭据, 不返回密钥本身 */
export async function loadCredentials(): Promise<CredentialSnapshot> {
  const [dir, auth] = await Promise.all([
    resolveAgentDir(),
    readAuth(),
  ])
  const entries = Object.entries(auth)
    .filter(([, value]) => value !== null && typeof value === "object")
    .map(([provider, value]) => ({
      provider,
      kind: value.type ?? "key",
    }))

  return {
    dir,
    entries,
    active: null,
  }
}

/** 写入 API key 凭据, 会关闭现有会话进程, 新会话生效 */
export async function saveCredential(provider: string, key: string): Promise<void> {
  const trimmed = provider.trim()
  if (trimmed === "")
    throw new Error("provider 不能为空")
  if (key.trim() === "")
    throw new Error("key 不能为空")

  const auth = await readAuth()
  auth[trimmed] = {
    type: "key",
    key: key.trim(),
  }
  await writeAuth(auth)
}

/** 移除凭据, 同样关闭现有会话进程 */
export async function removeCredential(provider: string): Promise<void> {
  const auth = await readAuth()
  if (!(provider in auth))
    return

  delete auth[provider]
  await writeAuth(auth)
}
