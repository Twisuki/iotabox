import type { PluginInfo } from "@iotabox/types"

export interface HomeGroup {
  id: string
  name: string
  plugins: string[]
  default: boolean
}

export interface HomeConfig {
  version: 1
  groups: HomeGroup[]
  recent: string[]
}

export interface HomeGroupView {
  id: string
  name: string
  plugins: PluginInfo[]
  default: boolean
}

export const CONFIG_STORE_KEY = "config"
export const CONFIG_VERSION = 1
export const RECENT_LIMIT = 8
export const DEFAULT_GROUP_NAME = "默认"
export const NEW_GROUP_NAME = "新分组"
