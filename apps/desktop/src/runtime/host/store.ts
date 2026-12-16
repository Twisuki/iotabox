import type { StoreBinding } from "@iotabox/context"
import { log } from "@/logger"
import { bridge, hostPaths } from "./state"

const PERSIST_DELAY_MS = 300

const storeData = new Map<string, Map<string, unknown>>()
const storeWatchers = new Map<string, Set<(value: unknown) => void>>()
const persistTimers = new Map<string, ReturnType<typeof setTimeout>>()

function scopeData(scope: string): Map<string, unknown> {
  const existing = storeData.get(scope)
  if (existing !== undefined)
    return existing

  const created = new Map<string, unknown>()
  storeData.set(scope, created)
  return created
}

function watchKey(scope: string, key: string): string {
  return `${scope}:${key}`
}

function persistScope(scope: string): void {
  if (scope.includes("#") || hostPaths.data === "")
    return

  const existing = persistTimers.get(scope)
  if (existing !== undefined)
    clearTimeout(existing)

  persistTimers.set(scope, setTimeout(() => {
    persistTimers.delete(scope)
    const value = Object.fromEntries(scopeData(scope))
    void bridge.store.write(scope, value).catch((error: unknown) => {
      log.warn("store persist failed", scope, error)
    })
  }, PERSIST_DELAY_MS))
}

export const storeBinding: StoreBinding = {
  get: (scope, key) => scopeData(scope).get(key),
  set: (scope, key, value) => {
    scopeData(scope).set(key, value)
    persistScope(scope)
    storeWatchers.get(watchKey(scope, key))?.forEach(cb => cb(value))
  },
  delete: (scope, key) => {
    scopeData(scope).delete(key)
    persistScope(scope)
  },
  keys: scope => [
    ...scopeData(scope).keys(),
  ],
  watch: (scope, key, cb) => {
    const composite = watchKey(scope, key)
    let watchers = storeWatchers.get(composite)
    if (watchers === undefined) {
      watchers = new Set()
      storeWatchers.set(composite, watchers)
    }
    watchers.add(cb)
    return () => {
      watchers.delete(cb)
    }
  },
}

/** 移除某个 scope 的内存数据、监听与落盘文件 */
export function removeStoreScope(scope: string): void {
  storeData.delete(scope)
  for (const key of [
    ...storeWatchers.keys(),
  ]) {
    if (key.startsWith(`${scope}:`))
      storeWatchers.delete(key)
  }
  const timer = persistTimers.get(scope)
  if (timer !== undefined) {
    clearTimeout(timer)
    persistTimers.delete(scope)
  }
  void bridge.store.remove(scope).catch((error: unknown) => {
    log.warn("store cleanup failed", scope, error)
  })
}

export async function loadStore(): Promise<void> {
  const entries = await bridge.fs.list(hostPaths.data).catch(() => [])
  for (const entry of entries) {
    if (entry.kind !== "file" || !entry.name.endsWith(".json"))
      continue
    const scope = entry.name.slice(0, -5)
    if (scope === "")
      continue
    const value = await bridge.store.read(scope).catch(() => ({}))
    storeData.set(scope, new Map(Object.entries(value)))
  }
}
