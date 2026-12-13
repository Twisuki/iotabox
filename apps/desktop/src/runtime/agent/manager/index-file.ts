import type { SessionIndex, StoredSession } from "./state"
import { log } from "@/logger"
import { bridge, resolvePaths } from "./paths"
import { KEEP_SESSIONS, live } from "./state"

const INDEX_VERSION = 1

let loaded = false

export function hasIndexLoaded(): boolean {
  return loaded
}

export function markIndexLoaded(): void {
  loaded = true
}

export async function readIndex(): Promise<StoredSession[]> {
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

export async function writeIndex(): Promise<void> {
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
