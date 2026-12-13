import type { DeclaredCapability } from "./capability"

export interface PluginManifest {
  id: string
  name: string
  version: string
  hostApi: string
  entry?: string
  ui?: boolean
  multiInstance?: boolean
  capabilities?: DeclaredCapability[]
  autostart?: boolean
  icon?: string
}

export type PluginSource = "builtin" | "external"

export interface PluginInfo extends PluginManifest {
  source: PluginSource
  enabled: boolean
  loaded: boolean
  error?: string
  sourceError?: string
  updateAvailable?: boolean
}
