import type { RegistryEntry } from "@iotabox/core"
import type { PluginInfo } from "@iotabox/types"

export function pluginInfo(entry: RegistryEntry): PluginInfo {
  return {
    ...entry.manifest,
    source: entry.source,
    enabled: entry.enabled,
    loaded: true,
  }
}
