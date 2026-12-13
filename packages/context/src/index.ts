import type { Bridge } from "@iotabox/bridge"
import type { Host, RegistryEntry } from "@iotabox/core"
import type { AgentAccess, AgentApi, AgentRunResult, AgentSessionHandle, AgentSessionInfo, AgentStartOptions, AlertOptions, Context, DeclaredCapability, EndpointApi, FsApi, FsBase, HostApi, HostSettings, InstancesApi, LogApi, NotifyHandle, NotifyOptions, PathsApi, PluginInfo, ProcessApi, RegistryApi, SelfApi, StoreNamespace, TabApi, TaskApi, TaskHandle, TaskOptions, ToastHandle, ToastOptions, UiApi } from "@iotabox/types"
import {

  BUILTIN_ONLY_CAPABILITIES,

  ContextError,

} from "@iotabox/types"

export interface TabBinding {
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

export interface ContextBindings {
  agent: AgentBinding
  tab: TabBinding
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
  args: unknown
  source: "builtin" | "external"
  capabilities: DeclaredCapability[]
  signal: AbortSignal
  paths: { data: string, temp: string, cwd: string | null }
  bridge: Bridge
  host: Host
  bindings: ContextBindings
}

function notReady<T>(feature: string): Promise<T> {
  return Promise.reject(new ContextError("EUNAVAILABLE", `${feature} is not implemented yet`))
}

function pluginInfo(entry: RegistryEntry): PluginInfo {
  return {
    ...entry.manifest,
    source: entry.source,
    enabled: entry.enabled,
    loaded: true,
  }
}

export function createContext(options: ContextOptions): Context {
  const { instanceId, pluginId, args, source, capabilities, signal, paths, host, bindings } = options

  const can = (capability: DeclaredCapability): boolean => {
    const builtinOnly = BUILTIN_ONLY_CAPABILITIES as readonly string[]
    if (builtinOnly.includes(capability) && source !== "builtin")
      return false
    if (capabilities.includes(capability))
      return true
    if (capability.startsWith("endpoints:invoke:"))
      return capabilities.includes("endpoints:invoke")
    return false
  }

  const require = (capability: DeclaredCapability, feature: string): Promise<void> => {
    if (can(capability))
      return Promise.resolve()
    return Promise.reject(new ContextError("EPERM", `${feature} requires ${capability}`))
  }

  const namespace = (scope: string, read: DeclaredCapability, write: DeclaredCapability, feature: string): StoreNamespace => ({
    get: <T = unknown>(key: string) => require(read, `${feature}.get`).then(() => bindings.store.get(scope, key) as T | undefined),
    set: (key, value) => require(write, `${feature}.set`).then(() => {
      bindings.store.set(scope, key, value)
    }),
    delete: key => require(write, `${feature}.delete`).then(() => {
      bindings.store.delete(scope, key)
    }),
    keys: () => require(read, `${feature}.keys`).then(() => bindings.store.keys(scope)),
    watch: (key, cb) => {
      if (!can(read))
        return () => undefined
      return bindings.store.watch(scope, key, cb)
    },
  })

  const requireAgentCwd = (cwd: AgentStartOptions["cwd"]): Promise<void> =>
    require(
      cwd?.base === "abs"
        ? "agent:abs"
        : "agent:run",
      `agent.cwd.${cwd?.base ?? "workspace"}`,
    )

  const self: SelfApi = {
    id: instanceId,
    pluginId,
    args,
    signal,
    stop: () => host.stop(instanceId).catch((error: unknown) => {
      if (error instanceof ContextError && error.code === "ENOENT")
        return
      throw error
    }),
    abort: (reason) => {
      bindings.abort(reason)
      return Promise.resolve()
    },
  }

  const log: LogApi = {
    debug: (msg, meta) => options.bridge.log.write("debug", pluginId, msg, meta),
    info: (msg, meta) => options.bridge.log.write("info", pluginId, msg, meta),
    warn: (msg, meta) => options.bridge.log.write("warn", pluginId, msg, meta),
    error: (msg, meta) => options.bridge.log.write("error", pluginId, msg, meta),
  }

  const pathsApi: PathsApi = paths

  const fsCapability = {
    data: "fs:data",
    temp: "fs:temp",
    cwd: "fs:cwd",
    abs: "fs:abs",
  } as const satisfies Record<FsBase, DeclaredCapability>

  const absolute = (base: FsBase, path: string): Promise<string> => require(
    fsCapability[base],
    `fs.${base}`,
  ).then(() => {
    if (base === "abs")
      return path

    const root = base === "data"
      ? paths.data
      : base === "temp"
        ? paths.temp
        : paths.cwd
    if (root === null || root === "")
      throw new ContextError("EUNAVAILABLE", `fs base ${base} is not available`)
    return `${root}/${path}`
  })

  const fs: FsApi = {
    readText: (base, path) => absolute(base, path).then(target => options.bridge.fs.readText(target)),
    writeText: (base, path, data) => absolute(base, path)
      .then(target => options.bridge.fs.writeText(target, data)),
    readBytes: (base, path) => absolute(base, path)
      .then(target => options.bridge.fs.readBytes(target)),
    writeBytes: (base, path, data) => absolute(base, path)
      .then(target => options.bridge.fs.writeBytes(target, data)),
    list: (base, path) => absolute(base, path).then(target => options.bridge.fs.list(target)),
    stat: (base, path) => absolute(base, path).then(target => options.bridge.fs.stat(target)),
    mkdir: (base, path, opts) => absolute(base, path)
      .then(target => options.bridge.fs.mkdir(target, opts)),
    remove: (base, path, opts) => absolute(base, path)
      .then(target => options.bridge.fs.remove(target, opts)),
    rename: (base, path, next) => absolute(base, path)
      .then(target => absolute(base, next)
        .then(nextTarget => options.bridge.fs.rename(target, nextTarget))),
    copy: (base, path, next) => absolute(base, path)
      .then(target => absolute(base, next)
        .then(nextTarget => options.bridge.fs.copy(target, nextTarget))),
  }

  const processApi: ProcessApi = {
    exec: (command, argv, opts) => require("process:exec", "process.exec")
      .then(() => options.bridge.process.exec(command, argv, opts)),
    spawn: (command, argv, opts) => require("process:spawn", "process.spawn")
      .then(() => options.bridge.process.spawn(command, argv, opts)),
    which: command => require("process:exec", "process.which")
      .then(() => options.bridge.process.which(command)),
    open: target => require("process:open", "process.open")
      .then(() => options.bridge.process.open(target)),
  }

  const instances: InstancesApi = {
    start: (target, payload) => require("instances:start", "instances.start")
      .then(() => host.start(target, payload)),
    stop: target => require("instances:stop", "instances.stop").then(() => host.stop(target)),
    stopForce: target => require("instances:stop", "instances.stop").then(() => host.stop(target, true)),
    reactivate: (target, payload) => require("instances:reactivate", "instances.reactivate")
      .then(() => host.reactivate(target, payload)),
  }

  const endpoints: EndpointApi = {
    expose: () => () => undefined,
    invoke: () => notReady("endpoints.invoke"),
    list: () => notReady("endpoints.list"),
  }

  const registry: RegistryApi = {
    selfPlugin: () => require("registry:self", "registry.selfPlugin")
      .then(() => host.listInstances({ pluginId })),
    query: filter => require("registry:all", "registry.query")
      .then(() => host.listInstances(filter)),
    plugins: () => require("registry:all", "registry.plugins")
      .then(() => host.listPlugins().map(pluginInfo)),
  }

  const hostApi: HostApi = {
    plugins: () => require("host:manage", "host.plugins")
      .then(() => host.listPlugins().map(pluginInfo)),
    info: () => require("host:manage", "host.info")
      .then(() => options.bridge.host.paths().then(paths => ({
        version: paths.version,
        identifier: paths.identifier,
        paths: {
          root: paths.root,
          data: paths.data,
          plugins: paths.plugins,
          logs: paths.logs,
          temp: paths.temp,
          agent: paths.agent,
          workspace: paths.workspace,
        },
      }))),
    setEnabled: (id, enabled) => require("host:manage", "host.setEnabled")
      .then(() => bindings.host.setEnabled(id, enabled)),
    rescan: () => require("host:manage", "host.rescan").then(() => bindings.host.rescan()),
    openPath: kind => require("host:manage", "host.openPath")
      .then(() => options.bridge.host.paths()
        .then(paths => options.bridge.host.openPath(paths[kind]))),
    restart: () => require("host:manage", "host.restart").then(() => options.bridge.host.restart()),
    settings: () => require("host:manage", "host.settings")
      .then(() => options.bridge.host.settings()),
    patchSettings: patch => require("host:manage", "host.patchSettings")
      .then(() => options.bridge.host.patchSettings(patch).then((settings) => {
        bindings.settings.changed(settings)
        return settings
      })),
    quit: () => require("host:manage", "host.quit")
      .then(() => options.bridge.host.quit()),
  }

  const tab: TabApi = {
    setTitle: title => require("tab:control", "tab.setTitle").then(() => {
      bindings.tab.setTitle(title)
    }),
    setBadge: text => require("tab:control", "tab.setBadge").then(() => {
      bindings.tab.setBadge(text)
    }),
    focus: () => require("tab:control", "tab.focus").then(() => {
      bindings.tab.focus()
    }),
    close: () => require("tab:control", "tab.close").then(() => {
      bindings.tab.close()
    }),
    guard: fn => require("tab:control", "tab.guard").then(() => bindings.tab.guard(fn)),
  }

  const agentOwner: AgentOwner = {
    instanceId,
    pluginId,
    access: can("agent:exec")
      ? "exec"
      : can("agent:write")
        ? "write"
        : "read",
  }

  const agent: AgentApi = {
    start: opts => require("agent:run", "agent.start")
      .then(() => requireAgentCwd(opts?.cwd))
      .then(() => bindings.agent.start(agentOwner, opts ?? {})),
    run: opts => require("agent:run", "agent.run")
      .then(() => requireAgentCwd(opts.cwd))
      .then(() => bindings.agent.run(agentOwner, opts)),
    list: () => require("agent:run", "agent.list")
      .then(() => bindings.agent.list(agentOwner)),
  }

  const task: TaskApi = {
    create: options => require("task:control", "task.create")
      .then(() => bindings.task.create(options)),
  }

  const ui: UiApi = {
    setThemeSource: () => notReady("ui.setThemeSource"),
    resize: opts => require("ui:window", "ui.resize")
      .then(() => options.bridge.window.setSize(opts.width, opts.height)),
  }

  return {
    self,
    log,
    paths: pathsApi,
    fs,
    process: processApi,
    instances,
    endpoints,
    registry,
    host: hostApi,
    tab,
    task,
    toast: (opts: ToastOptions) => require("toast", "toast").then(() => bindings.notifications.toast(opts)),
    notify: (opts: NotifyOptions) => require("notify", "notify").then(() => bindings.notifications.notify(opts)),
    alert: (opts: AlertOptions) => require("alert", "alert").then(() => bindings.notifications.alert(opts)),
    ui,
    agent,
    store: {
      instance: namespace(instanceId, "store:instance", "store:instance", "store.instance"),
      plugin: namespace(pluginId, "store:plugin", "store:plugin", "store.plugin"),
      global: namespace("global", "store:global:read", "store:global:write", "store.global"),
    },
    can,
  }
}
