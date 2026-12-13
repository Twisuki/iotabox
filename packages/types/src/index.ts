export const CAPABILITIES = [
  "fs:data",
  "fs:temp",
  "fs:cwd",
  "fs:abs",
  "process:exec",
  "process:spawn",
  "process:open",
  "instances:start",
  "instances:stop",
  "instances:reactivate",
  "endpoints:expose",
  "endpoints:invoke",
  "registry:self",
  "registry:all",
  "tab:control",
  "task:control",
  "toast",
  "notify",
  "alert",
  "store:instance",
  "store:plugin",
  "store:global:read",
  "store:global:write",
  "ui:theme",
  "ui:window",
  "host:manage",
  "agent:run",
  "agent:write",
  "agent:exec",
  "agent:abs",
] as const

export type Capability = (typeof CAPABILITIES)[number]

export type TargetCapability = `endpoints:invoke:${string}`

export type DeclaredCapability = Capability | TargetCapability

/** capability 的中文名称, 用于界面展示 */
export const CAPABILITY_LABELS: Record<Capability, string> = {
  "fs:data": "读写数据目录",
  "fs:temp": "读写临时目录",
  "fs:cwd": "读写工作目录",
  "fs:abs": "读写任意路径",
  "process:exec": "执行命令",
  "process:spawn": "启动子进程",
  "process:open": "打开文件或链接",
  "instances:start": "启动插件实例",
  "instances:stop": "停止插件实例",
  "instances:reactivate": "重新激活实例",
  "endpoints:expose": "暴露端点",
  "endpoints:invoke": "调用端点",
  "registry:self": "查看自身实例",
  "registry:all": "查看全部插件",
  "tab:control": "控制标签页",
  "task:control": "创建与更新任务",
  "toast": "弹出提示",
  "notify": "发送通知",
  "alert": "弹出确认框",
  "store:instance": "实例级存储",
  "store:plugin": "插件级存储",
  "store:global:read": "读取全局存储",
  "store:global:write": "写入全局存储",
  "ui:theme": "设置主题",
  "ui:window": "调整窗口",
  "host:manage": "管理宿主",
  "agent:run": "启动 agent 会话",
  "agent:write": "agent 可写入文件",
  "agent:exec": "agent 可执行命令",
  "agent:abs": "agent 可用任意工作目录",
}

/** 需要用户特别当心的能力: 会绕过数据目录与插件边界 */
export const HIGH_RISK_CAPABILITIES: readonly DeclaredCapability[] = [
  "fs:abs",
  "process:exec",
  "process:spawn",
  "process:open",
]

/** 返回 capability 的中文名称, 目标能力与未知能力降级为可读字符串 */
export function capabilityLabel(capability: DeclaredCapability): string {
  if (capability.startsWith("endpoints:invoke:"))
    return `调用端点 ${capability.slice("endpoints:invoke:".length)}`
  return (CAPABILITY_LABELS as Record<string, string>)[capability] ?? capability
}

export const BUILTIN_ONLY_CAPABILITIES = [
  "registry:all",
  "store:global:write",
  "ui:window",
  "host:manage",
] as const satisfies readonly Capability[]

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

export const CONTEXT_ERROR_CODES = [
  "ENOENT",
  "EPERM",
  "EINVAL",
  "ETIMEDOUT",
  "EABORTED",
  "EUNAVAILABLE",
  "EREMOTE",
] as const

export type ContextErrorCode = (typeof CONTEXT_ERROR_CODES)[number]

export class ContextError extends Error {
  readonly code: ContextErrorCode
  override readonly cause: unknown

  constructor(code: ContextErrorCode, message: string, cause?: unknown) {
    super(message)
    this.name = "ContextError"
    this.code = code
    this.cause = cause
  }
}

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

export interface EndpointInfo {
  pluginId: string
  instanceId: string
  name: string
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

export type FsBase = "data" | "temp" | "cwd" | "abs"

export interface FileEntry {
  name: string
  kind: "file" | "dir"
  size: number
  mtime: number
}

export interface ExecOptions {
  cwd?: string
  env?: Record<string, string>
  timeout?: number
  signal?: AbortSignal
}

export interface ExecResult {
  code: number
  stdout: string
  stderr: string
}

export interface SpawnHandle {
  pid: number
  stdout: ReadableStream<Uint8Array> | null
  stderr: ReadableStream<Uint8Array> | null
  exited: Promise<number>
  kill: (signal?: string) => Promise<void>
}

export interface FsApi {
  readText: (base: FsBase, path: string) => Promise<string>
  writeText: (base: FsBase, path: string, data: string) => Promise<void>
  readBytes: (base: FsBase, path: string) => Promise<Uint8Array>
  writeBytes: (base: FsBase, path: string, data: Uint8Array) => Promise<void>
  list: (base: FsBase, path: string) => Promise<FileEntry[]>
  stat: (base: FsBase, path: string) => Promise<FileEntry>
  mkdir: (base: FsBase, path: string, opts?: { recursive?: boolean }) => Promise<void>
  remove: (base: FsBase, path: string, opts?: { recursive?: boolean }) => Promise<void>
  rename: (base: FsBase, path: string, next: string) => Promise<void>
  copy: (base: FsBase, path: string, next: string) => Promise<void>
}

export interface ProcessApi {
  exec: (command: string, args?: string[], opts?: ExecOptions) => Promise<ExecResult>
  spawn: (command: string, args?: string[], opts?: ExecOptions) => Promise<SpawnHandle>
  which: (command: string) => Promise<string | null>
  open: (target: string) => Promise<void>
}

export interface InstancesApi {
  start: (pluginId: string, args?: unknown) => Promise<StartResult>
  stop: (instanceId: string) => Promise<void>
  stopForce: (instanceId: string) => Promise<void>
  reactivate: (instanceId: string, args?: unknown) => Promise<void>
}

export interface InvokeOptions {
  timeout?: number
  signal?: AbortSignal
  start?: boolean
}

export interface EndpointApi {
  expose: (name: string, handler: (payload?: unknown) => unknown | Promise<unknown>) => () => void
  invoke: (
    target: { instance?: string, plugin?: string },
    name: string,
    payload?: unknown,
    opts?: InvokeOptions,
  ) => Promise<unknown>
  list: () => Promise<EndpointInfo[]>
}

export interface RegistryQuery {
  pluginId?: string
  state?: InstanceState
  hasTab?: boolean
}

export interface RegistryApi {
  selfPlugin: () => Promise<InstanceInfo[]>
  query: (filter?: RegistryQuery) => Promise<InstanceInfo[]>
  plugins: () => Promise<PluginInfo[]>
}

export type ThemeSource = "system" | "light" | "dark"

export interface ThemePrimary {
  /** 主色相, 0-360 */
  hue: number
  /** chroma 上限, 缺省由生成器按色域决定 */
  chroma?: number
}

export interface ThemeSettings {
  source: ThemeSource
  primary: ThemePrimary
}

export interface TaskProgress {
  /** 0 到 1, 省略表示不确定进度 */
  value?: number
  /** 进度旁的文字 */
  label?: string
}

export interface TaskOptions {
  title: string
  detail?: string
  progress?: TaskProgress
  /** 用户点关闭时调用, 用于取消真实工作 */
  onClose?: () => void | Promise<void>
}

export interface TaskHandle {
  readonly id: string
  setTitle: (title: string) => void
  setDetail: (detail: string | null) => void
  setProgress: (progress: TaskProgress | null) => void
  finish: () => void
  fail: (detail?: string) => void
  remove: () => void
}

export interface TaskApi {
  create: (options: TaskOptions) => Promise<TaskHandle>
}

export type AgentAccess = "read" | "write" | "exec"

export type AgentSessionStatus = "starting" | "idle" | "running" | "stopped"

export interface AgentCwd {
  base: "workspace" | "data" | "cwd" | "abs"
  path?: string
}

export interface AgentStartOptions {
  cwd?: AgentCwd
  title?: string
  model?: string
  thinking?: string
  prompt?: string
}

export interface AgentPromptOptions {
  streamingBehavior?: "steer" | "followUp"
}

export type AgentEvent
  = | { type: "delta", block: "text" | "thinking", delta: string }
    | { type: "message" }
    | { type: "tool", phase: "start" | "end", callId: string, name: string, isError: boolean }
    | { type: "settled", aborted: boolean }
    | { type: "stopped" }
    | { type: "error", code: string, message: string }

export interface AgentSessionHandle {
  readonly id: string
  readonly cwd: string
  readonly access: AgentAccess
  readonly status: AgentSessionStatus
  prompt: (text: string, opts?: AgentPromptOptions) => Promise<"started" | "queued" | "handled">
  steer: (text: string) => Promise<void>
  abort: () => Promise<void>
  stop: () => Promise<void>
  messages: () => Promise<unknown[]>
  on: (cb: (event: AgentEvent) => void) => () => void
  focus: () => Promise<void>
}

export interface AgentSessionInfo {
  id: string
  title: string
  cwd: string
  access: AgentAccess
  status: AgentSessionStatus
  createdAt: number
  lastActiveAt: number
}

export interface AgentRunResult {
  text: string
  stopped: "settled" | "aborted" | "failed"
}

export interface AgentApi {
  start: (opts?: AgentStartOptions) => Promise<AgentSessionHandle>
  run: (opts: AgentStartOptions & { prompt: string }) => Promise<AgentRunResult>
  list: () => Promise<AgentSessionInfo[]>
}

export interface TabApi {
  setTitle: (title: string) => Promise<void>
  setBadge: (text: string | null) => Promise<void>
  focus: () => Promise<void>
  close: () => Promise<void>
  guard: (guard: () => boolean | Promise<boolean>) => Promise<() => void>
}

export type NotificationLevel = "info" | "success" | "warn" | "error"

export interface ToastOptions {
  level?: NotificationLevel
  title: string
  body?: string
  timeout?: number
}

export interface NotifyOptions extends ToastOptions {
  silent?: boolean
}

export interface AlertOptions {
  level?: Exclude<NotificationLevel, "success">
  title: string
  body?: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
}

export interface ToastHandle {
  dismiss: () => void
}

export interface NotifyHandle extends ToastHandle {
  id: string
}

export interface UiApi {
  setThemeSource: (source: ThemeSource) => Promise<void>
  resize: (opts: { width: number, height: number }) => Promise<void>
}

export interface StoreNamespace {
  get: <T = unknown>(key: string) => Promise<T | undefined>
  set: (key: string, value: unknown) => Promise<void>
  delete: (key: string) => Promise<void>
  keys: () => Promise<string[]>
  watch: (key: string, cb: (value: unknown) => void) => () => void
}

export interface StoreApi {
  readonly instance: StoreNamespace
  readonly plugin: StoreNamespace
  readonly global: StoreNamespace
}

export type LogLevel = "debug" | "info" | "warn" | "error"

export interface LogApi {
  debug: (msg: string, meta?: unknown) => void
  info: (msg: string, meta?: unknown) => void
  warn: (msg: string, meta?: unknown) => void
  error: (msg: string, meta?: unknown) => void
}

export interface PathsApi {
  readonly data: string
  readonly temp: string
  readonly cwd: string | null
}

export interface SelfApi {
  readonly id: string
  readonly pluginId: string
  readonly args: unknown
  readonly signal: AbortSignal
  /** 终止自身实例, 走 onStop */
  stop: () => Promise<void>
  abort: (reason?: string) => Promise<void>
}

export interface KeyboardSettings {
  /** 显示/隐藏窗口, 系统级, 窗口隐藏时仍生效 */
  toggleWindow: string
  closeTab: string
  nextTab: string
  prevTab: string
  toggleSidebar: string
  openSettings: string
  reopenTab: string
  reloadTab: string
  toggleFullscreen: string
}

export const DEFAULT_KEYBOARD: KeyboardSettings = {
  toggleWindow: "Alt+I",
  closeTab: "Ctrl+W",
  nextTab: "Ctrl+Tab",
  prevTab: "Ctrl+Shift+Tab",
  toggleSidebar: "Ctrl+B",
  openSettings: "Ctrl+,",
  reopenTab: "Ctrl+Shift+T",
  reloadTab: "F5",
  toggleFullscreen: "F11",
}

export interface HostSettings {
  theme: ThemeSettings
  keyboard: KeyboardSettings
  layout: { sidebarCollapsed: boolean }
  startup: { autostart: string[] }
  agent: { appendPrompt: string, expandThinking: boolean, expandTools: boolean }
  plugins: { disabled: string[] }
  log: { level: LogLevel }
}

export interface HostSettingsPatch {
  theme?: Partial<HostSettings["theme"]>
  keyboard?: Partial<KeyboardSettings>
  layout?: Partial<HostSettings["layout"]>
  startup?: Partial<HostSettings["startup"]>
  agent?: Partial<HostSettings["agent"]>
  plugins?: Partial<HostSettings["plugins"]>
  log?: Partial<HostSettings["log"]>
}

export type HostPathKind = "root" | "data" | "plugins" | "logs" | "temp" | "agent" | "workspace"

export interface HostInfo {
  version: string
  identifier: string
  paths: {
    root: string
    data: string
    plugins: string
    logs: string
    temp: string
    agent: string
    workspace: string
  }
}

export interface HostApi {
  plugins: () => Promise<PluginInfo[]>
  info: () => Promise<HostInfo>
  setEnabled: (id: string, enabled: boolean) => Promise<void>
  rescan: () => Promise<void>
  openPath: (kind: HostPathKind) => Promise<void>
  restart: () => Promise<void>
  settings: () => Promise<HostSettings>
  patchSettings: (patch: HostSettingsPatch) => Promise<HostSettings>
  quit: () => Promise<void>
}

export interface Context {
  readonly self: SelfApi
  readonly log: LogApi
  readonly paths: PathsApi
  readonly fs: FsApi
  readonly process: ProcessApi
  readonly instances: InstancesApi
  readonly endpoints: EndpointApi
  readonly registry: RegistryApi
  readonly host: HostApi
  readonly tab: TabApi
  readonly task: TaskApi
  readonly toast: (opts: ToastOptions) => Promise<ToastHandle>
  readonly notify: (opts: NotifyOptions) => Promise<NotifyHandle>
  readonly alert: (opts: AlertOptions) => Promise<boolean>
  readonly ui: UiApi
  readonly store: StoreApi
  readonly agent: AgentApi
  can: (capability: DeclaredCapability) => boolean
}
