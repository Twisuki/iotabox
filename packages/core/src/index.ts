import type { InstanceInfo, InstanceState, PluginManifest, PluginSource, StartResult } from "@iotabox/types"
import {
  ContextError,

} from "@iotabox/types"

export interface RegistryEntry {
  manifest: PluginManifest
  source: PluginSource
  enabled: boolean
}

export interface InstanceRecord {
  info: InstanceInfo
  tabId?: string
}

export class Host {
  private readonly plugins = new Map<string, RegistryEntry>()
  private readonly instances = new Map<string, InstanceRecord>()
  private sequence = 0

  register(entry: RegistryEntry): void {
    this.plugins.set(entry.manifest.id, entry)
  }

  unregister(pluginId: string): void {
    this.plugins.delete(pluginId)
  }

  listPlugins(): RegistryEntry[] {
    return [
      ...this.plugins.values(),
    ]
  }

  getPlugin(pluginId: string): RegistryEntry | undefined {
    return this.plugins.get(pluginId)
  }

  listInstances(filter?: { pluginId?: string, state?: InstanceState, hasTab?: boolean }): InstanceInfo[] {
    return [
      ...this.instances.values(),
    ]
      .map(record => record.info)
      .filter((info) => {
        if (filter?.pluginId !== undefined && info.pluginId !== filter.pluginId)
          return false
        if (filter?.state !== undefined && info.state !== filter.state)
          return false
        if (filter?.hasTab !== undefined && info.hasTab !== filter.hasTab)
          return false
        return true
      })
  }

  nextInstanceId(pluginId: string): string {
    this.sequence += 1
    return `${pluginId}#${this.sequence}`
  }

  track(record: InstanceRecord): void {
    this.instances.set(record.info.instanceId, record)
  }

  untrack(instanceId: string): void {
    this.instances.delete(instanceId)
  }

  async start(_pluginId: string, _args?: unknown): Promise<StartResult> {
    throw new ContextError("EUNAVAILABLE", "instance start is not implemented yet")
  }

  async stop(_instanceId: string, force = false): Promise<void> {
    throw new ContextError("EUNAVAILABLE", `instance stop is not implemented yet (force: ${force})`)
  }
}
