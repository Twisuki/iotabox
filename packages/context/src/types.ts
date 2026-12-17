import type { Bridge } from "@iotabox/bridge"
import type { Host } from "@iotabox/core"
import type { AgentAccess, AgentRunResult, AgentSessionHandle, AgentSessionInfo, AgentStartOptions, AlertOptions, DeclaredCapability, EndpointHandler, EndpointInfo, HostSettings, HttpRequestInit, HttpResponse, InstanceSurface, InvokeOptions, NotifyHandle, NotifyOptions, StoreNamespace, TaskHandle, TaskOptions, ToastHandle, ToastOptions, WsConnection, WsConnectOptions } from "@iotabox/types"

export interface UiBinding {
  setTitle: (title: string) => void
  setBadge: (text: string | null) => void
  focus: () => void
  close: () => void
  guard: (guard: () => boolean | Promise<boolean>) => () => void
}

export interface StoreBinding {
  get: (scope: string, key: string) => unknown
  set: (scope: string, key: string, value: unknown) => void
  delete: (scope: string, key: string) => void
  keys: (scope: string) => string[]
  watch: (scope: string, key: string, cb: (value: unknown) => void) => () => void
}

export interface TaskBinding {
  create: (options: TaskOptions) => TaskHandle
}

export interface NotificationBinding {
  toast: (opts: ToastOptions) => ToastHandle
  notify: (opts: NotifyOptions) => NotifyHandle
  alert: (opts: AlertOptions) => Promise<boolean>
}

export interface SettingsBinding {
  changed: (settings: HostSettings) => void
}

export interface AgentOwner {
  instanceId: string
  pluginId: string
  access: AgentAccess
}

export interface AgentBinding {
  start: (owner: AgentOwner, opts: AgentStartOptions) => Promise<AgentSessionHandle>
  run: (owner: AgentOwner, opts: AgentStartOptions & { prompt: string }) => Promise<AgentRunResult>
  list: (owner: AgentOwner) => Promise<AgentSessionInfo[]>
  focus: (owner: AgentOwner, sessionId: string) => Promise<void>
}

export interface HostManageBinding {
  setEnabled: (pluginId: string, enabled: boolean) => Promise<void>
  rescan: () => Promise<void>
}

export interface EndpointOwner {
  instanceId: string
  pluginId: string
  builtin: boolean
  canInvoke: (targetPluginId: string) => boolean
}

export interface EndpointBinding {
  expose: (owner: EndpointOwner, name: string, handler: EndpointHandler) => () => void
  invoke: (
    owner: EndpointOwner,
    target: { instance?: string, plugin?: string },
    name: string,
    payload?: unknown,
    opts?: InvokeOptions,
  ) => Promise<unknown>
  list: (owner: EndpointOwner) => Promise<EndpointInfo[]>
}

export interface NetBinding {
  httpFetch: (owner: string, url: string, init?: HttpRequestInit) => Promise<HttpResponse>
  wsConnect: (owner: string, url: string, opts?: WsConnectOptions) => Promise<WsConnection>
}

export interface ContextBindings {
  agent: AgentBinding
  endpoints: EndpointBinding
  net: NetBinding
  ui: UiBinding
  task: TaskBinding
  store: StoreBinding
  notifications: NotificationBinding
  settings: SettingsBinding
  host: HostManageBinding
  abort: (reason?: string) => void
}

export interface ContextOptions {
  instanceId: string
  pluginId: string
  surface: InstanceSurface
  widgetId: string | null
  args: unknown
  source: "builtin" | "external"
  capabilities: DeclaredCapability[]
  signal: AbortSignal
  paths: { data: string, temp: string, cwd: string | null }
  bridge: Bridge
  host: Host
  bindings: ContextBindings
}

/** capability 检查与命名空间工厂 */
export interface Guard {
  can: (capability: DeclaredCapability) => boolean
  require: (capability: DeclaredCapability, feature: string) => Promise<void>
  namespace: (scope: string, read: DeclaredCapability, write: DeclaredCapability, feature: string) => StoreNamespace
}
