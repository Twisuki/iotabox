import type { DeclaredCapability, InstanceSurface } from "@iotabox/types"

export interface SandboxPaths {
  data: string
  temp: string
  cwd: string | null
}

export type SandboxMode = "instance" | "descriptor"

export interface SandboxInitPayload {
  token: string
  mode: SandboxMode
  production: boolean
  instanceId: string
  pluginId: string
  surface: InstanceSurface
  widgetId: string | null
  args: unknown
  paths: SandboxPaths
  capabilities: DeclaredCapability[]
  source: "builtin" | "external"
  aborted: boolean
}

export interface SandboxInitMessage {
  type: "iotabox:init"
  payload: SandboxInitPayload
  port: MessagePort
}

export interface SandboxReadyMessage {
  type: "iotabox:ready"
  token: string
  ok: boolean
  error?: string
}

export interface SandboxErrorShape {
  code?: string
  message: string
  detail?: unknown
}
