import type { Bridge } from "@iotabox/bridge"
import type { PluginInstallRecord, RegistryFile } from "./types"

export async function readInstalls(bridge: Bridge, registryPath: string): Promise<PluginInstallRecord[]> {
  const raw = await bridge.fs.readText(registryPath).catch(() => null)
  if (raw === null)
    return []

  try {
    const value = JSON.parse(raw) as Partial<RegistryFile>
    return Array.isArray(value.entries)
      ? value.entries.filter(item => typeof item?.id === "string" && typeof item?.source === "string")
      : []
  }
  catch {
    return []
  }
}

export function writeInstalls(bridge: Bridge, registryPath: string, entries: PluginInstallRecord[]): Promise<void> {
  const file: RegistryFile = { version: 1, entries }
  return bridge.fs.writeText(registryPath, `${JSON.stringify(file, null, 2)}\n`)
}
