import type { Host, RegistryEntry } from "@iotabox/core"
import type { PluginDescriptor } from "../sandbox/descriptor"
import type { SandboxSession } from "../sandbox/session"
import { ContextError } from "@iotabox/types"
import { builtinPlugins } from "../builtin"
import { describeDefinition } from "../sandbox/descriptor"
import { createSandboxSession } from "../sandbox/session"
import { loadPluginArtifact } from "./artifact"

interface CacheEntry {
  key: string
  value: PluginDescriptor
}

let hostRef: Host | null = null
const cache = new Map<string, CacheEntry>()

export function bindDescriptorHost(host: Host): void {
  hostRef = host
}

export function invalidateDescriptor(pluginId?: string): void {
  if (pluginId === undefined) {
    cache.clear()
    return
  }
  cache.delete(pluginId)
}

function entryOf(pluginId: string): RegistryEntry {
  if (hostRef === null)
    throw new ContextError("EUNAVAILABLE", "descriptor service is not ready")
  const entry = hostRef.getPlugin(pluginId)
  if (entry === undefined)
    throw new ContextError("ENOENT", `plugin ${pluginId} is not registered`)
  if (!entry.enabled)
    throw new ContextError("EPERM", `plugin ${pluginId} is disabled`)
  return entry
}

async function builtinDescriptor(entry: RegistryEntry): Promise<PluginDescriptor> {
  const plugin = builtinPlugins.find(item => item.manifest.id === entry.manifest.id)
  if (plugin === undefined)
    throw new ContextError("ENOENT", `plugin ${entry.manifest.id} has no module`)
  return describeDefinition(plugin.definition, entry.manifest.capabilities ?? [])
}

async function sandboxDescriptor(entry: RegistryEntry): Promise<PluginDescriptor> {
  const artifact = await loadPluginArtifact(entry)
  const container = document.createElement("div")
  container.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;z-index:-1"
  document.body.appendChild(container)
  let session: SandboxSession | null = null
  try {
    session = createSandboxSession({
      pluginId: entry.manifest.id,
      capabilities: entry.manifest.capabilities ?? [],
      source: entry.source,
      mode: "descriptor",
      plugin: artifact,
      container,
    })
    await session.start()
    return await session.call<PluginDescriptor>("describe")
  }
  finally {
    session?.stop()
    container.remove()
  }
}

/** 获取插件可序列化描述符, 结果按产物指纹缓存 */
export async function describePlugin(pluginId: string): Promise<PluginDescriptor> {
  const entry = entryOf(pluginId)
  const key = entry.source === "builtin"
    ? `builtin:${entry.manifest.version}`
    : `external:${entry.fingerprint ?? entry.manifest.version}`
  const cached = cache.get(pluginId)
  if (cached !== undefined && cached.key === key)
    return cached.value

  const value = entry.source === "builtin"
    ? await builtinDescriptor(entry)
    : await sandboxDescriptor(entry)
  cache.set(pluginId, {
    key,
    value,
  })
  return value
}
