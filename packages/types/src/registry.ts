import type { InstanceInfo, InstanceState } from "./instance"

import type { PluginInfo } from "./manifest"

export interface RegistryQuery {
  pluginId?: string
  state?: InstanceState
  hasTab?: boolean
}

export interface RegistryApi {
  selfPlugin: () => Promise<InstanceInfo[]>
  query: (filter?: RegistryQuery) => Promise<InstanceInfo[]>
  plugins: () => Promise<PluginInfo[]>
}
