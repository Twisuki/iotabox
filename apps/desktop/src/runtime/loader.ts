import type { Bridge } from "@iotabox/bridge"
import type { PluginManifest, PluginModule } from "@iotabox/types"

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
  load: (input: PluginLoadInput) => Promise<PluginModule>
  release: (pluginId: string) => void
}

interface LoadedModule {
  fingerprint: string
  module: PluginModule
}

function joinPath(base: string, name: string): string {
  return `${base.replace(/[\\/]+$/u, "")}/${name}`
}

function revoke(urls: string[]): void {
  for (const url of urls)
    URL.revokeObjectURL(url)
}

async function importEntry(bridge: Bridge, baseUrl: string, entry: string): Promise<{ module: PluginModule, urls: string[] }> {
  if (REMOTE_ENTRY.test(entry)) {
    const module = await import(/* @vite-ignore */ entry) as PluginModule
    return { module, urls: [] }
  }

  const code = await bridge.fs.readText(joinPath(baseUrl, entry))
  const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }))
  try {
    const module = await import(/* @vite-ignore */ url) as PluginModule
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

/** 外部插件模块载入器: 文件读入内存后以 blob 载入, 每次重载天然破缓存 */
export function createPluginLoader({ bridge }: PluginLoaderOptions): PluginLoader {
  const loaded = new Map<string, LoadedModule>()
  const urls = new Map<string, string[]>()

  const track = (pluginId: string, next: string[]): void => {
    urls.set(pluginId, [
      ...(urls.get(pluginId) ?? []),
      ...next,
    ])
  }

  const load = async (input: PluginLoadInput): Promise<PluginModule> => {
    const cached = loaded.get(input.pluginId)
    if (cached !== undefined && cached.fingerprint === input.fingerprint)
      return cached.module

    const entry = input.manifest.entry ?? "index.js"
    const { module, urls: entryUrls } = await importEntry(bridge, input.baseUrl, entry)
    track(input.pluginId, entryUrls)

    const styleUrl = await injectStyle(bridge, input.pluginId, input.baseUrl).catch(() => null)
    if (styleUrl !== null)
      track(input.pluginId, [styleUrl])

    loaded.set(input.pluginId, { fingerprint: input.fingerprint, module })
    return module
  }

  const release = (pluginId: string): void => {
    loaded.delete(pluginId)
    revoke(urls.get(pluginId) ?? [])
    urls.delete(pluginId)

    for (const link of document.querySelectorAll(`link[data-iotabox-plugin="${pluginId}"]`))
      link.remove()
  }

  return { load, release }
}
