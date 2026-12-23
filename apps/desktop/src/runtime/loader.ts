import type { RegistryEntry } from "@iotabox/core"
import type { SandboxPluginInput } from "./sandbox/session"
import { loadPluginArtifact } from "./host/artifact"
import { invalidateDescriptor } from "./host/descriptor"

export interface PluginLoader {
  loadArtifact: (entry: RegistryEntry) => Promise<SandboxPluginInput>
  release: (pluginId: string) => void
}

/** 外部插件加载器: 只负责读取产物, 运行态由沙箱会话承载 */
export function createPluginLoader(): PluginLoader {
  return {
    loadArtifact: entry => loadPluginArtifact(entry),
    release: (pluginId) => {
      invalidateDescriptor(pluginId)
    },
  }
}
