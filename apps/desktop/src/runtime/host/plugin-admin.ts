import type { Host } from "@iotabox/core"
import type { PluginInfo, PluginManifest } from "@iotabox/types"
import type { PluginInstallMode, PluginManager } from "../plugins"
import { auditManifest, checkHostApi, parseManifest } from "@iotabox/plugin"
import { ContextError } from "@iotabox/types"
import { usePluginIconStore } from "@/stores/plugin-icon"
import { applySettings } from "../settings"
import { bridge, getHostVersion } from "./state"

let manager: PluginManager | null = null

export function bindPluginManager(next: PluginManager): void {
  manager = next
}

export function currentManager(): PluginManager | null {
  return manager
}

function requireManager(): PluginManager {
  if (manager === null)
    throw new ContextError("EUNAVAILABLE", "plugin manager is not ready")
  return manager
}

export async function setPluginEnabled(host: Host, pluginId: string, enabled: boolean): Promise<void> {
  const entry = host.getPlugin(pluginId)
  if (entry === undefined)
    throw new ContextError("ENOENT", `plugin ${pluginId} is not registered`)

  if (!enabled) {
    for (const info of host.listInstances({ pluginId }))
      await host.stop(info.instanceId, true).catch(() => undefined)
  }

  const current = await bridge.host.settings()
  const disabled = new Set(current.plugins.disabled)
  if (enabled)
    disabled.delete(pluginId)
  else
    disabled.add(pluginId)

  const autostart = enabled
    ? current.startup.autostart
    : current.startup.autostart.filter(id => id !== pluginId)

  const settings = await bridge.host.patchSettings({
    plugins: {
      disabled: [...disabled],
    },
    startup: { autostart },
  })

  host.setPluginEnabled(pluginId, enabled)
  applySettings(settings)
  await manager?.rescan()
}

export async function rescanPlugins(): Promise<void> {
  await requireManager().rescan()
}

export function pickPluginFolder(): Promise<string | null> {
  return bridge.dialog.pickFolder("选择插件目录")
}

export async function inspectPlugin(dir: string): Promise<PluginManifest> {
  const raw = await bridge.fs.readText(`${dir}/manifest.json`)
  const manifest = parseManifest(JSON.parse(raw))
  const audit = auditManifest(manifest, "external")
  if (audit.errors.length > 0)
    throw new ContextError("EINVAL", audit.errors.join("; "))
  checkHostApi(manifest, getHostVersion())
  return manifest
}

export function installPlugin(source: string, mode: PluginInstallMode): Promise<PluginInfo[]> {
  return requireManager().install({ source, mode })
}

export async function updatePlugin(pluginId: string): Promise<PluginInfo[]> {
  const infos = await requireManager().update(pluginId)
  usePluginIconStore.getState().clearPluginIcon(pluginId)
  return infos
}

export async function removePlugin(pluginId: string): Promise<PluginInfo[]> {
  const infos = await requireManager().remove(pluginId)
  usePluginIconStore.getState().clearPluginIcon(pluginId)
  return infos
}
