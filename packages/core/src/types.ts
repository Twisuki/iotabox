import type { InstanceInfo, PluginManifest, PluginSource } from "@iotabox/types"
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

/** 单个插件实例的运行驱动: 进程内实现或沙箱 iframe 实现 */
export interface InstanceDriver {
  /** 执行 onInit; 返回 abort 时实例直接回收 */
  init: () => Promise<{ abort: true } | void>
  mount: () => Promise<void>
  reactivate: (args: unknown) => Promise<void>
  stop: () => Promise<void>
  error: (reason: unknown) => Promise<void>
  dispose: () => void
}

export interface InstanceDriverInput {
  record: InstanceRecord
  controller: AbortController
  host: Host
}

export interface InstanceFactory {
  createDriver: (entry: RegistryEntry, input: InstanceDriverInput) => Promise<InstanceDriver>
}
