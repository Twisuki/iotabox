import type { PluginInfo } from "@iotabox/types"

export interface NewTabGroup {
  id: string
  name: string
  plugins: string[]
  default: boolean
}

export interface NewTabConfig {
  version: 1
  groups: NewTabGroup[]
  recent: string[]
}

export interface NewTabGroupView {
  id: string
  name: string
  plugins: PluginInfo[]
  default: boolean
}

export const CONFIG_VERSION = 1
export const RECENT_LIMIT = 8
export const DEFAULT_GROUP_NAME = "默认"
export const NEW_GROUP_NAME = "新分组"
export const RECENT_GROUP_ID = "recent"
