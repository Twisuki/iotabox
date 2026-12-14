import type { Bridge } from "@iotabox/bridge"
import type { PluginDefinition, PluginManifest } from "@iotabox/types"
import { auditDefinition } from "@iotabox/plugin"
import { ContextError } from "@iotabox/types"
import { log } from "@/logger"

const REMOTE_ENTRY = /^https?:\/\//u
const STYLE_FILE = "index.css"

interface PluginLoaderOptions {
  bridge: Bridge
}

export interface PluginLoadInput {
  pluginId: string
  manifest: PluginManifest
  baseUrl: string
  fingerprint: string
}

export interface PluginLoader {
  load: (input: PluginLoadInput) => Promise<PluginDefinition>
  release: (pluginId: string) => void
}

interface LoadedDefinition {
  fingerprint: string
  definition: PluginDefinition
}

interface ModuleNamespace {
  default?: unknown
}

function joinPath(base: string, name: string): string {
  return `${base.replace(/[\\/]+$/u, "")}/${name}`
}

function revoke(urls: string[]): void {
  for (const url of urls)
    URL.revokeObjectURL(url)
}

async function importEntry(bridge: Bridge, baseUrl: string, entry: string): Promise<{ module: ModuleNamespace, urls: string[] }> {
  if (REMOTE_ENTRY.test(entry)) {
    const module = await import(/* @vite-ignore */ entry) as ModuleNamespace
    return { module, urls: [] }
  }

  const code = await bridge.fs.readText(joinPath(baseUrl, entry))
  const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }))
  try {
    const module = await import(/* @vite-ignore */ url) as ModuleNamespace
    return {
      module,
      urls: [url],
    }
  }
  catch (error) {
    revoke([url])
    throw error
  }
}

async function injectStyle(bridge: Bridge, pluginId: string, baseUrl: string): Promise<string | null> {
  const css = await bridge.fs.readText(joinPath(baseUrl, STYLE_FILE)).catch(() => null)
  if (css === null)
    return null

  const url = URL.createObjectURL(new Blob([css], { type: "text/css" }))
  const link = document.createElement("link")
  link.rel = "stylesheet"
  link.href = url
  link.dataset.iotaboxPlugin = pluginId
  document.head.appendChild(link)
  return url
}

/** 外部插件载入器: 文件读入内存后以 blob 载入, 每次重载天然破缓存 */
export function createPluginLoader({ bridge }: PluginLoaderOptions): PluginLoader {
  const loaded = new Map<string, LoadedDefinition>()
  const pending = new Map<string, Promise<PluginDefinition>>()
  const urls = new Map<string, string[]>()

  function track(pluginId: string, next: string[]): void {
    urls.set(pluginId, [
      ...(urls.get(pluginId) ?? []),
      ...next,
    ])
  }

  /** 读取并校验定义对象, 同一插件并发载入只走一次 */
  async function fetchDefinition(input: PluginLoadInput): Promise<PluginDefinition> {
    const entry = input.manifest.entry ?? "index.js"
    const { module, urls: entryUrls } = await importEntry(bridge, input.baseUrl, entry)
    track(input.pluginId, entryUrls)

    const audit = auditDefinition(module.default, input.manifest)
    for (const warning of audit.warnings)
      log.warn(`plugin ${input.pluginId}`, warning)
    if (audit.errors.length > 0)
      throw new ContextError("EINVAL", `插件定义不合法: ${audit.errors.join("; ")}`)

    const styleUrl = await injectStyle(bridge, input.pluginId, input.baseUrl).catch(() => null)
    if (styleUrl !== null)
      track(input.pluginId, [styleUrl])

    loaded.set(input.pluginId, { fingerprint: input.fingerprint, definition: audit.definition })
    return audit.definition
  }

  function load(input: PluginLoadInput): Promise<PluginDefinition> {
    const cached = loaded.get(input.pluginId)
    if (cached !== undefined && cached.fingerprint === input.fingerprint)
      return Promise.resolve(cached.definition)

    const inflight = pending.get(input.pluginId)
    if (inflight !== undefined)
      return inflight

    const task = fetchDefinition(input).finally(() => pending.delete(input.pluginId))
    pending.set(input.pluginId, task)
    return task
  }

  function release(pluginId: string): void {
    loaded.delete(pluginId)
    pending.delete(pluginId)
    revoke(urls.get(pluginId) ?? [])
    urls.delete(pluginId)

    for (const link of document.querySelectorAll(`link[data-iotabox-plugin="${pluginId}"]`))
      link.remove()
  }

  return { load, release }
}
