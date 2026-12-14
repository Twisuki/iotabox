import type { PluginInfo } from "@iotabox/types"
import type { PluginInstallRecord, PluginManager, PluginManagerOptions, PluginStatus } from "./types"
import { auditManifest } from "@iotabox/plugin"
import { ContextError } from "@iotabox/types"
import { artifactOf, fingerprintOf, joinPath, messageOf, placeholderInfo, readManifest, replaceDir, resolveSource } from "./artifact"
import { readInstalls, writeInstalls } from "./registry"

const REGISTRY_FILE = "plugins.json"

/** 外部插件扫描, 安装与更新 */
export function createPluginManager(options: PluginManagerOptions): PluginManager {
  const { host, bridge, rootPath, pluginsPath, hostVersion, release, onChange } = options
  const statuses = new Map<string, PluginStatus>()

  const registryPath = joinPath(rootPath, REGISTRY_FILE)

  const list = (): PluginInfo[] => {
    const infos: PluginInfo[] = []
    for (const entry of host.listPlugins()) {
      const status = statuses.get(entry.manifest.id)
      infos.push({
        ...entry.manifest,
        source: entry.source,
        enabled: entry.enabled,
        loaded: true,
        error: status?.error,
        sourceError: status?.sourceError,
        updateAvailable: status?.updateAvailable,
      })
    }

    for (const [id, status] of statuses) {
      if (host.getPlugin(id) !== undefined)
        continue
      infos.push(placeholderInfo(id, status))
    }

    return infos
  }

  const publish = (): PluginInfo[] => {
    const infos = list()
    onChange(infos)
    return infos
  }

  const stopInstances = async (pluginId: string): Promise<void> => {
    for (const info of host.listInstances({ pluginId }))
      await host.stop(info.instanceId, true).catch(() => undefined)
  }

  const applyRecord = async (record: PluginInstallRecord, disabled: Set<string>): Promise<void> => {
    const dir = artifactOf(record, pluginsPath)
    const manifest = await readManifest(bridge, dir, hostVersion)
    const fingerprint = await fingerprintOf(bridge, dir, manifest)
    const enabled = !disabled.has(record.id)
    const previous = host.getPlugin(record.id)

    const status: PluginStatus = {
      mode: record.mode,
      source: record.source,
      warnings: auditManifest(manifest, "external").warnings,
    }

    if (record.mode === "copied") {
      const sourceDir = resolveSource(record.source)
      const sourceManifest = await readManifest(bridge, sourceDir, hostVersion).catch(() => null)
      if (sourceManifest === null)
        status.sourceError = "来源不可用"
      else
        status.updateAvailable = sourceManifest.version !== manifest.version
    }

    statuses.set(record.id, status)

    if (previous === undefined || previous.fingerprint !== fingerprint) {
      host.register({
        manifest,
        source: "external",
        enabled,
        baseUrl: dir,
        fingerprint,
      })
      return
    }

    host.setPluginEnabled(record.id, enabled)
  }

  const removeRecord = async (id: string, entries: PluginInstallRecord[]): Promise<PluginInstallRecord[]> => {
    const record = entries.find(item => item.id === id)
    if (record === undefined)
      throw new ContextError("ENOENT", `插件 ${id} 未安装`)

    await stopInstances(id)
    host.unregister(id)
    statuses.delete(id)
    release(id)

    if (record.mode === "copied")
      await bridge.fs.remove(joinPath(pluginsPath, id), { recursive: true }).catch(() => undefined)

    return entries.filter(item => item.id !== id)
  }

  const scan = async (): Promise<PluginInfo[]> => {
    const entries = await readInstalls(bridge, registryPath)
    const settings = await bridge.host.settings().catch(() => null)
    const disabled = new Set(settings?.plugins.disabled ?? [])
    const known = new Set(entries.map(item => item.id))

    statuses.clear()

    for (const record of entries) {
      try {
        await applyRecord(record, disabled)
      }
      catch (error) {
        statuses.set(record.id, {
          mode: record.mode,
          source: record.source,
          warnings: [],
          error: messageOf(error),
        })
        await stopInstances(record.id)
        host.unregister(record.id)
      }
    }

    for (const entry of host.listPlugins()) {
      if (entry.source !== "external" || known.has(entry.manifest.id))
        continue
      await stopInstances(entry.manifest.id)
      host.unregister(entry.manifest.id)
      release(entry.manifest.id)
    }

    return publish()
  }

  const findRecord = async (id: string): Promise<PluginInstallRecord> => {
    const entries = await readInstalls(bridge, registryPath)
    const record = entries.find(item => item.id === id)
    if (record === undefined)
      throw new ContextError("ENOENT", `插件 ${id} 未安装`)
    return record
  }

  return {
    list,

    load: scan,

    rescan: scan,

    async install({ source, mode }) {
      const dir = resolveSource(source)
      const manifest = await readManifest(bridge, dir, hostVersion)
      await fingerprintOf(bridge, dir, manifest)

      const entries = await readInstalls(bridge, registryPath)
      if (entries.some(item => item.id === manifest.id))
        throw new ContextError("EPERM", `插件 ${manifest.id} 已安装`)
      if (host.getPlugin(manifest.id) !== undefined)
        throw new ContextError("EPERM", `插件 ${manifest.id} 与内置插件重名`)

      if (mode === "copied")
        await replaceDir(bridge, dir, joinPath(pluginsPath, manifest.id))

      await writeInstalls(bridge, registryPath, [
        ...entries,
        {
          id: manifest.id,
          source: `dir:${dir}`,
          mode,
          installedAt: new Date().toISOString(),
        },
      ])

      return scan()
    },

    async update(id) {
      const record = await findRecord(id)
      const sourceDir = resolveSource(record.source)
      const manifest = await readManifest(bridge, sourceDir, hostVersion)

      if (manifest.id !== record.id)
        throw new ContextError("EINVAL", `来源清单 id 已变为 ${manifest.id}, 请移除后重新导入`)

      if (record.mode === "copied") {
        await stopInstances(id)
        await replaceDir(bridge, sourceDir, joinPath(pluginsPath, id))
      }

      return scan()
    },

    async remove(id) {
      await writeInstalls(bridge, registryPath, await removeRecord(id, await readInstalls(bridge, registryPath)))
      return scan()
    },
  }
}

export type { PluginInstallMode, PluginInstallRecord, PluginManager, PluginManagerOptions, PluginStatus } from "./types"
