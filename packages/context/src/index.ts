import type { Bridge } from "@iotabox/bridge"
import type { Host } from "@iotabox/core"
import type { AlertOptions, Context, DeclaredCapability, EndpointApi, FsApi, HostApi, InstancesApi, LogApi, NotifyHandle, NotifyOptions, PathsApi, ProcessApi, RegistryApi, SelfApi, StoreNamespace, TabApi, ToastHandle, ToastOptions, UiApi } from "@iotabox/types"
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

export interface NotificationBinding {
  toast: (opts: ToastOptions) => ToastHandle
  notify: (opts: NotifyOptions) => NotifyHandle
  alert: (opts: AlertOptions) => Promise<boolean>
}

export interface ContextBindings {
  tab: TabBinding
  store: StoreBinding
  notifications: NotificationBinding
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

  const self: SelfApi = {
    id: instanceId,
    pluginId,
    args,
    signal,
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

  const fs: FsApi = {
    readText: () => notReady("fs.readText"),
    writeText: () => notReady("fs.writeText"),
    readBytes: () => notReady("fs.readBytes"),
    writeBytes: () => notReady("fs.writeBytes"),
    list: () => notReady("fs.list"),
    stat: () => notReady("fs.stat"),
    mkdir: () => notReady("fs.mkdir"),
    remove: () => notReady("fs.remove"),
    rename: () => notReady("fs.rename"),
    copy: () => notReady("fs.copy"),
  }

  const processApi: ProcessApi = {
    exec: () => notReady("process.exec"),
    spawn: () => notReady("process.spawn"),
    which: () => notReady("process.which"),
    open: () => notReady("process.open"),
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
  }

  const hostApi: HostApi = {
    plugins: () => require("host:manage", "host.plugins")
      .then(() => host.listPlugins().map(entry => ({
        ...entry.manifest,
        source: entry.source,
        enabled: entry.enabled,
        loaded: true,
      }))),
    setEnabled: () => notReady("host.setEnabled"),
    rescan: () => notReady("host.rescan"),
    openPath: kind => notReady(`host.openPath(${kind})`),
    settings: () => options.bridge.host.settings(),
    patchSettings: patch => options.bridge.host.patchSettings(patch),
    quit: () => options.bridge.host.quit(),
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
    toast: (opts: ToastOptions) => require("toast", "toast").then(() => bindings.notifications.toast(opts)),
    notify: (opts: NotifyOptions) => require("notify", "notify").then(() => bindings.notifications.notify(opts)),
    alert: (opts: AlertOptions) => require("alert", "alert").then(() => bindings.notifications.alert(opts)),
    ui,
    store: {
      instance: namespace(instanceId, "store:instance", "store:instance", "store.instance"),
      plugin: namespace(pluginId, "store:plugin", "store:plugin", "store.plugin"),
      global: namespace("global", "store:global:read", "store:global:write", "store.global"),
    },
    can,
  }
}
