import type { Context, InstanceInfo, PluginDefinition, PluginManifest, PluginSource } from "@iotabox/types"
import type { Host } from "./host"

export interface RegistryEntry {
  manifest: PluginManifest
  source: PluginSource
  enabled: boolean
  // 外部插件的产物目录
  baseUrl?: string
  // 产物指纹, 用于判断是否需要重新载入
  fingerprint?: string
}

export interface InstanceRecord {
  info: InstanceInfo
  tabId?: string
}

export type HostEventType = "start" | "stop" | "update"

export interface HostEvent {
  type: HostEventType
  info: InstanceInfo
  /** 失败事件附带的错误信息 */
  error?: string
}

export interface InstanceFactory {
  createDefinition: (entry: RegistryEntry) => Promise<PluginDefinition>
  createContext: (input: { record: InstanceRecord, definition: PluginDefinition, controller: AbortController, host: Host }) => Context
}
