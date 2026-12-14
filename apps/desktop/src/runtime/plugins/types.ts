import type { Bridge } from "@iotabox/bridge"
import type { Host } from "@iotabox/core"
import type { PluginInfo } from "@iotabox/types"

export type PluginInstallMode = "linked" | "copied"

export interface PluginInstallRecord {
  /** 插件 id, 冗余保存以便产物不可读时仍能展示与移除 */
  id: string
  /** 来源声明, 形如 dir:<path> */
  source: string
  /** 安装模式 */
  mode: PluginInstallMode
  /** 安装时间 */
  installedAt: string
}

export interface RegistryFile {
  version: number
  entries: PluginInstallRecord[]
}

export interface PluginStatus {
  mode: PluginInstallMode
  source: string
  warnings: string[]
  error?: string
  sourceError?: string
  updateAvailable?: boolean
}

export interface PluginManagerOptions {
  host: Host
  bridge: Bridge
  /** 宿主数据根目录 */
  rootPath: string
  /** 外部插件安装目录 */
  pluginsPath: string
  /** 宿主版本, 用于 hostApi 校验 */
  hostVersion: string
  /** 释放插件产物资源 (blob 与样式) */
  release: (pluginId: string) => void
  /** 插件列表变化时通知宿主 */
  onChange: (plugins: PluginInfo[]) => void
}

export interface PluginManager {
  list: () => PluginInfo[]
  load: () => Promise<PluginInfo[]>
  rescan: () => Promise<PluginInfo[]>
  install: (input: { source: string, mode: PluginInstallMode }) => Promise<PluginInfo[]>
  update: (id: string) => Promise<PluginInfo[]>
  remove: (id: string) => Promise<PluginInfo[]>
}
