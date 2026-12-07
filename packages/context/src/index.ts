import type { Bridge } from "@iotabox/bridge"
import type { Host } from "@iotabox/core"
import type { Context, DeclaredCapability, EndpointApi, FsApi, HostApi, InstancesApi, LogApi, PathsApi, PluginSource, ProcessApi, RegistryApi, SelfApi, StoreApi, StoreNamespace, TabApi, UiApi } from "@iotabox/types"
import { BUILTIN_ONLY_CAPABILITIES, ContextError } from "@iotabox/types"

export interface ContextOptions {
  instanceId: string
  pluginId: string
  args: unknown
  source: PluginSource
  capabilities: DeclaredCapability[]
  signal: AbortSignal
  paths: { data: string, temp: string, cwd: string | null }
  bridge: Bridge
  host: Host
}

function notReady<T>(feature: string): Promise<T> {
  return Promise.reject(new ContextError("EUNAVAILABLE", `${feature} is not implemented yet`))
}

function stubNamespace(): StoreNamespace {
  return {
    get: () => notReady("store.get"),
    set: () => notReady("store.set"),
    delete: () => notReady("store.delete"),
    keys: () => notReady("store.keys"),
    watch: () => () => undefined,
  }
}

export function createContext(options: ContextOptions): Context {
  const { instanceId, pluginId, args, source, capabilities, signal, paths } = options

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

  const self: SelfApi = {
    id: instanceId,
    pluginId,
    args,
    signal,
    abort: () => notReady("self.abort"),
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
    start: () => notReady("instances.start"),
    stop: () => notReady("instances.stop"),
    stopForce: () => notReady("instances.stopForce"),
    reactivate: () => notReady("instances.reactivate"),
  }

  const endpoints: EndpointApi = {
    expose: () => () => undefined,
    invoke: () => notReady("endpoints.invoke"),
    list: () => notReady("endpoints.list"),
  }

  const registry: RegistryApi = {
    selfPlugin: () => Promise.resolve(options.host.listInstances({ pluginId })),
    query: filter => (can("registry:all")
      ? Promise.resolve(options.host.listInstances(filter))
      : Promise.reject(new ContextError("EPERM", "registry:all is not granted"))),
  }

  const host: HostApi = {
    plugins: () => notReady("host.plugins"),
    setEnabled: () => notReady("host.setEnabled"),
    rescan: () => notReady("host.rescan"),
    openPath: kind => notReady(`host.openPath(${kind})`),
    settings: () => options.bridge.host.settings(),
    patchSettings: patch => options.bridge.host.patchSettings(patch),
    quit: () => options.bridge.host.quit(),
  }

  const tab: TabApi = {
    setTitle: () => notReady("tab.setTitle"),
    setBadge: () => notReady("tab.setBadge"),
    focus: () => notReady("tab.focus"),
    close: () => notReady("tab.close"),
    guard: () => notReady("tab.guard"),
  }

  const ui: UiApi = {
    setThemeSource: () => notReady("ui.setThemeSource"),
    resize: opts => options.bridge.window.setSize(opts.width, opts.height),
  }

  const store: StoreApi = {
    instance: stubNamespace(),
    plugin: stubNamespace(),
    global: stubNamespace(),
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
    host,
    tab,
    toast: () => notReady("toast"),
    notify: () => notReady("notify"),
    alert: () => notReady("alert"),
    ui,
    store,
    can,
  }
}
