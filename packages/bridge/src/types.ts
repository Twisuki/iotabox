import type { ExecOptions, ExecResult, FileEntry, HostSettings, HostSettingsPatch, HttpRequestInit, HttpResponse, LogLevel, SpawnHandle, SpawnOptions, WsConnection, WsConnectOptions } from "@iotabox/types"

export interface BridgeFs {
  readText: (path: string, root?: string) => Promise<string>
  writeText: (path: string, data: string, root?: string) => Promise<void>
  readBytes: (path: string, root?: string) => Promise<Uint8Array>
  writeBytes: (path: string, data: Uint8Array, root?: string) => Promise<void>
  list: (path: string, root?: string) => Promise<FileEntry[]>
  stat: (path: string, root?: string) => Promise<FileEntry>
  mkdir: (path: string, opts?: { recursive?: boolean }, root?: string) => Promise<void>
  remove: (path: string, opts?: { recursive?: boolean }, root?: string) => Promise<void>
  rename: (path: string, next: string, root?: string) => Promise<void>
  copy: (path: string, next: string, root?: string) => Promise<void>
}

export interface BridgeProcess {
  exec: (command: string, args?: string[], opts?: ExecOptions) => Promise<ExecResult>
  spawn: (command: string, args: string[] | undefined, opts: SpawnOptions | undefined, owner: string) => Promise<SpawnHandle>
  which: (command: string) => Promise<string | null>
  open: (target: string) => Promise<void>
  stopOwner: (owner: string) => Promise<void>
}

export interface BridgeNet {
  httpFetch: (url: string, init: HttpRequestInit | undefined, owner: string) => Promise<HttpResponse>
  wsConnect: (url: string, opts: WsConnectOptions | undefined, owner: string) => Promise<WsConnection>
  cancelOwner: (owner: string) => Promise<void>
}

export interface BridgeStore {
  read: (file: string) => Promise<Record<string, unknown>>
  write: (file: string, value: Record<string, unknown>) => Promise<void>
  remove: (file: string) => Promise<void>
}

export interface BridgeDialog {
  pickFolder: (title?: string) => Promise<string | null>
  pickFile: (title?: string, extensions?: string[]) => Promise<string | null>
}

export interface BridgeClipboard {
  readText: () => Promise<string>
  writeText: (text: string) => Promise<void>
}

export interface BridgeLog {
  write: (level: LogLevel, scope: string, message: string, meta?: unknown) => void
}

export interface BridgeWindow {
  geometry: () => Promise<{ width: number, height: number, maximized: boolean }>
  setSize: (width: number, height: number) => Promise<void>
  minimize: () => Promise<void>
  toggleMaximize: () => Promise<void>
  toggleFullscreen: () => Promise<void>
  close: () => Promise<void>
  applyChrome: () => Promise<void>
}

export interface HostPaths {
  root: string
  builtinPlugins: string
  data: string
  plugins: string
  logs: string
  temp: string
  agent: string
  workspace: string
  piAgent: string
  extension: string
  version: string
  identifier: string
}

export interface BridgeHost {
  settings: () => Promise<HostSettings>
  patchSettings: (patch: HostSettingsPatch) => Promise<HostSettings>
  paths: () => Promise<HostPaths>
  openPath: (path: string) => Promise<void>
  restart: () => Promise<void>
  setHotkey: (accelerator: string) => Promise<void>
  quit: () => Promise<void>
}

export interface BridgeAgent {
  spawn: (opts: AgentSpawnOptions) => Promise<AgentSpawnResult>
  /** 是否还有该 id 的 pi 进程在运行 */
  alive: (id: string) => Promise<boolean>
  send: (id: string, line: string) => Promise<void>
  kill: (id: string) => Promise<void>
  bridgePort: () => Promise<number>
  bridgeReply: (id: string, payload: AgentToolReply) => Promise<void>
  onLine: (cb: (event: AgentLine) => void) => Promise<() => void>
  onStderr: (cb: (event: AgentLine) => void) => Promise<() => void>
  onExit: (cb: (event: AgentExit) => void) => Promise<() => void>
  onToolRequest: (cb: (event: AgentToolRequest) => void) => Promise<() => void>
  buildPlugin: (dir: string, entry?: string) => Promise<PluginBuildResult>
}

export interface PluginBuildResult {
  code: number
  stdout: string
  stderr: string
}

export interface Bridge {
  fs: BridgeFs
  dialog: BridgeDialog
  clipboard: BridgeClipboard
  process: BridgeProcess
  net: BridgeNet
  store: BridgeStore
  log: BridgeLog
  window: BridgeWindow
  host: BridgeHost
  agent: BridgeAgent
}

export interface AgentSpawnOptions {
  id: string
  cwd?: string
  args?: string[]
  env?: Record<string, string>
}

export interface AgentSpawnResult {
  id: string
  pid: number
}

export interface AgentLine {
  id: string
  line: string
}

export interface AgentExit {
  id: string
  code: number
  stderrTail: string[]
}

export interface AgentToolRequest {
  requestId: string
  session: string
  token: string
  tool: string
  args: unknown
}

export interface AgentToolReply {
  ok: boolean
  code?: string
  text: string
}
