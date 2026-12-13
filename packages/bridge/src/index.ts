import type { ContextErrorCode, ExecOptions, ExecResult, FileEntry, HostSettings, HostSettingsPatch, LogLevel, SpawnHandle } from "@iotabox/types"
import {
  ContextError,

} from "@iotabox/types"
import { invoke } from "@tauri-apps/api/core"
import { listen } from "@tauri-apps/api/event"

export interface BridgeFs {
  readText: (path: string) => Promise<string>
  writeText: (path: string, data: string) => Promise<void>
  readBytes: (path: string) => Promise<Uint8Array>
  writeBytes: (path: string, data: Uint8Array) => Promise<void>
  list: (path: string) => Promise<FileEntry[]>
  stat: (path: string) => Promise<FileEntry>
  mkdir: (path: string, opts?: { recursive?: boolean }) => Promise<void>
  remove: (path: string, opts?: { recursive?: boolean }) => Promise<void>
  rename: (path: string, next: string) => Promise<void>
  copy: (path: string, next: string) => Promise<void>
}

export interface BridgeProcess {
  exec: (command: string, args?: string[], opts?: ExecOptions) => Promise<ExecResult>
  spawn: (command: string, args?: string[], opts?: ExecOptions) => Promise<SpawnHandle>
  which: (command: string) => Promise<string | null>
  open: (target: string) => Promise<void>
}

export interface BridgeStore {
  read: (file: string) => Promise<Record<string, unknown>>
  write: (file: string, value: Record<string, unknown>) => Promise<void>
  remove: (file: string) => Promise<void>
}

export interface BridgeDialog {
  pickFolder: (title?: string) => Promise<string | null>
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
  process: BridgeProcess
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

const AGENT_LINE = "iotabox://agent/line"
const AGENT_STDERR = "iotabox://agent/stderr"
const AGENT_EXIT = "iotabox://agent/exit"
const AGENT_TOOL = "iotabox://agent/tool"

interface ErrorShape {
  code?: ContextErrorCode
  message?: string
  detail?: unknown
}

interface SpawnPayload {
  pid: number
}

const EXIT_POLL_MS = 300

function toContextError(error: unknown): ContextError {
  if (error instanceof ContextError)
    return error

  const shape = error as ErrorShape | undefined
  if (shape?.code !== undefined)
    return new ContextError(shape.code, shape.message ?? "bridge error", shape.detail)

  return new ContextError("EUNAVAILABLE", String(error ?? "bridge error"))
}

async function call<T>(command: string, payload?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, payload)
  }
  catch (error) {
    throw toContextError(error)
  }
}

function execOptions(opts?: ExecOptions): Record<string, unknown> | undefined {
  if (opts === undefined)
    return undefined

  const payload: Record<string, unknown> = {}
  if (opts.cwd !== undefined)
    payload.cwd = opts.cwd
  if (opts.env !== undefined)
    payload.env = opts.env
  if (opts.timeout !== undefined)
    payload.timeout = opts.timeout
  return payload
}

async function waitForExit(pid: number): Promise<number> {
  for (;;) {
    const code = await call<number | null>("process_exit_code", { pid })
    if (code !== null)
      return code
    await new Promise<void>(resolve => setTimeout(resolve, EXIT_POLL_MS))
  }
}

function subscribe<T>(event: string, cb: (payload: T) => void): Promise<() => void> {
  return listen<T>(event, record => cb(record.payload))
}

export function createBridge(): Bridge {
  return {
    fs: {
      readText: path => call("fs_read_text", { path }),
      writeText: (path, data) => call("fs_write_text", { path, data }),
      readBytes: async (path) => {
        const bytes = await call<number[]>("fs_read_bytes", { path })
        return new Uint8Array(bytes)
      },
      writeBytes: (path, data) => call("fs_write_bytes", {
        path,
        data: Array.from(data),
      }),
      list: path => call("fs_list", { path }),
      stat: path => call("fs_stat", { path }),
      mkdir: (path, opts) => call("fs_mkdir", { path, opts }),
      remove: (path, opts) => call("fs_remove", { path, opts }),
      rename: (path, next) => call("fs_rename", { path, next }),
      copy: (path, next) => call("fs_copy", { path, next }),
    },
    dialog: {
      pickFolder: title => call("dialog_pick_folder", { title }),
    },
    process: {
      exec: (command, args, opts) => call("process_exec", {
        command,
        args,
        opts: execOptions(opts),
      }),
      spawn: async (command, args, opts) => {
        const { pid } = await call<SpawnPayload>("process_spawn", {
          command,
          args,
          opts: execOptions(opts),
        })
        let exited: Promise<number> | undefined
        return {
          pid,
          stdout: null,
          stderr: null,
          get exited() {
            exited ??= waitForExit(pid)
            return exited
          },
          kill: async () => {
            await call("process_kill", { pid })
          },
        }
      },
      which: command => call("process_which", { command }),
      open: target => call("process_open", { target }),
    },
    store: {
      read: file => call("store_read", { file }),
      write: (file, value) => call("store_write", { file, value }),
      remove: file => call("store_remove", { file }),
    },
    log: {
      write: (level, scope, message, meta) => {
        void call("log_write", { level, scope, message, meta }).catch(() => undefined)
      },
    },
    window: {
      geometry: () => call("window_geometry"),
      setSize: (width, height) => call("window_set_size", { width, height }),
      minimize: () => call("window_minimize"),
      toggleMaximize: () => call("window_toggle_maximize"),
      toggleFullscreen: () => call("window_toggle_fullscreen"),
      close: () => call("window_close"),
      applyChrome: () => call("window_apply_chrome"),
    },
    host: {
      settings: () => call("host_settings"),
      patchSettings: patch => call("host_patch_settings", { patch }),
      paths: () => call("host_paths"),
      openPath: path => call("host_open_path", { path }),
      restart: () => call("host_restart"),
      setHotkey: accelerator => call("host_set_hotkey", { accelerator }),
      quit: () => call("host_quit"),
    },
    agent: {
      spawn: opts => call("agent_spawn", { opts }),
      alive: id => call("agent_alive", { id }),
      send: (id, line) => call("agent_send", { id, line }),
      kill: id => call("agent_kill", { id }),
      onLine: cb => subscribe<AgentLine>(AGENT_LINE, cb),
      onStderr: cb => subscribe<AgentLine>(AGENT_STDERR, cb),
      onExit: cb => subscribe<AgentExit>(AGENT_EXIT, cb),
      bridgePort: () => call("bridge_port"),
      bridgeReply: (id, payload) => call("bridge_reply", { id, payload }),
      onToolRequest: cb => subscribe<AgentToolRequest>(AGENT_TOOL, cb),
      buildPlugin: (dir, entry) => call("plugin_build", { dir, entry }),
    },
  }
}
