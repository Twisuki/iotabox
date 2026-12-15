import type { Context } from "./context"

export type InstanceState = "starting" | "running" | "stopping" | "failed"

/** 实例承载的面: 标签页或主页小组件 */
export type InstanceSurface = "tab" | "widget"

export interface InstanceInfo {
  instanceId: string
  pluginId: string
  state: InstanceState
  args?: unknown
  hasTab: boolean
  surface: InstanceSurface
  /** 小组件实例的 widget id, 标签页实例为 null */
  widgetId: string | null
}

export interface StartWidgetInput {
  widgetId: string
  placementId: string
  modes?: Record<string, string>
  config?: unknown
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
