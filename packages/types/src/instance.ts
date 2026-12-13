import type { Context } from "./context"

export type InstanceState = "starting" | "running" | "stopping" | "failed"

export interface InstanceInfo {
  instanceId: string
  pluginId: string
  state: InstanceState
  args?: unknown
  hasTab: boolean
}

export interface StartResult {
  instanceId: string
  reused: boolean
}

export interface AbortResult {
  abort: true
  reason?: string
}

export interface InstanceHooks {
  onInit?: (ctx: Context) => void | AbortResult | Promise<void | AbortResult>
  onMount?: (ctx: Context) => void | Promise<void>
  onActivate?: (ctx: Context) => void | Promise<void>
  onDeactivate?: (ctx: Context) => void | Promise<void>
  onReactivate?: (ctx: Context, args: unknown) => void | Promise<void>
  onStop?: (ctx: Context) => void | Promise<void>
  onError?: (ctx: Context, error: unknown) => void | Promise<void>
}

export interface PluginModule {
  default?: (props: { ctx: Context }) => unknown
  hooks?: InstanceHooks
}
