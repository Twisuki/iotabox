import type { ContextBindings, StoreBinding } from "@iotabox/context"
import type { RegistryEntry } from "@iotabox/core"
import type { AlertOptions, Context, HostSettings, NotificationLevel, NotifyHandle, NotifyOptions, PluginInfo, PluginManifest, PluginModule, ToastHandle, ToastOptions } from "@iotabox/types"
import type { PageContext } from "./page-context"
import type { BuiltinPage } from "./pages"
import type { PluginInstallMode } from "./plugins"
import { createBridge } from "@iotabox/bridge"
import { createContext as createInstanceContext } from "@iotabox/context"
import { Host } from "@iotabox/core"
import { auditManifest, checkHostApi, parseManifest } from "@iotabox/plugin"
import {

  ContextError,

} from "@iotabox/types"
import { log } from "@/logger"
import { useWorkbenchStore } from "@/stores/workbench"
import { loadCredentials, openAgentDir, probeActiveProviders, removeCredential, saveCredential } from "./agent/credentials"
import { pluginGuide } from "./agent/guide"
import { focusSession, listAgentSessions, releaseOwnerSessions, runAgentSession, startAgentSession } from "./agent/manager"
import { createPluginFiles } from "./agent/template"
import { configureAgentTools, installAgentToolBridge } from "./agent/tools"
import { builtinPlugins } from "./builtin"
import { configureKeyboardActions, configureKeyboardErrorHandler } from "./keyboard"
import { createPluginLoader } from "./loader"
import { pageOf } from "./pages"
import { createPluginManager } from "./plugins"
import { applySettings, loadSettings, toggleSidebar, updateSettings } from "./settings"
import { flushSnapshot, initSnapshot, installSnapshot, restoreSnapshot, scheduleSnapshot } from "./snapshot"
import { createTask, releaseTasks } from "./tasks"
import { toggleFullscreenWindow } from "./window"

const bridge = createBridge()

const hostPaths = {
  root: "",
  data: "",
  plugins: "",
  logs: "",
  temp: "",
}
const storeData = new Map<string, Map<string, unknown>>()
const storeWatchers = new Map<string, Set<(value: unknown) => void>>()
const guards = new Map<string, () => boolean | Promise<boolean>>()
let agentTaskSequence = 0
const agentTasks = new Map<string, { handle: ReturnType<typeof createTask>, instanceId: string }>()
const closedTabs: ClosedTab[] = []

interface ClosedTab {
  kind: "plugin" | "page"
  pluginId?: string
  pageId?: string
  args?: unknown
}

const CLOSED_TAB_LIMIT = 10
const pendingAlerts = new Map<string, (value: boolean) => void>()
const pendingInstalls = new Map<string, (value: boolean) => void>()
const persistTimers = new Map<string, ReturnType<typeof setTimeout>>()

const PERSIST_DELAY_MS = 300
const PEEK_DURATION = 6000

let sequence = 0
let hostVersion = "0.0.0"
let globalErrorsWatched = false
let pluginManager: ReturnType<typeof createPluginManager> | null = null

function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

function nextId(prefix: string): string {
  sequence += 1
  return `${prefix}-${sequence}`
}

function scopeData(scope: string): Map<string, unknown> {
  const existing = storeData.get(scope)
  if (existing !== undefined)
    return existing

  const created = new Map<string, unknown>()
  storeData.set(scope, created)
  return created
}

function watchKey(scope: string, key: string): string {
  return `${scope}:${key}`
}

function persistScope(scope: string): void {
  if (scope.includes("#") || hostPaths.data === "")
    return

  const existing = persistTimers.get(scope)
  if (existing !== undefined)
    clearTimeout(existing)

  persistTimers.set(scope, setTimeout(() => {
    persistTimers.delete(scope)
    const value = Object.fromEntries(scopeData(scope))
    void bridge.store.write(scope, value).catch((error: unknown) => {
      log.warn("store persist failed", scope, error)
    })
  }, PERSIST_DELAY_MS))
}

const storeBinding: StoreBinding = {
  get: (scope, key) => scopeData(scope).get(key),
  set: (scope, key, value) => {
    scopeData(scope).set(key, value)
    persistScope(scope)
    storeWatchers.get(watchKey(scope, key))?.forEach(cb => cb(value))
  },
  delete: (scope, key) => {
    scopeData(scope).delete(key)
    persistScope(scope)
  },
  keys: scope => [
    ...scopeData(scope).keys(),
  ],
  watch: (scope, key, cb) => {
    const composite = watchKey(scope, key)
    let watchers = storeWatchers.get(composite)
    if (watchers === undefined) {
      watchers = new Set()
      storeWatchers.set(composite, watchers)
    }
    watchers.add(cb)
    return () => {
      watchers.delete(cb)
    }
  },
}

function pushNotification(level: NotificationLevel, title: string, body?: string): string {
  const id = nextId("notice")
  useWorkbenchStore.getState().pushNotification({ id, level, title, body })
  return id
}

function dismissNotification(id: string): void {
  useWorkbenchStore.getState().dismissNotification(id)
}

const notifications = {
  toast: (opts: ToastOptions): ToastHandle => {
    const id = nextId("toast")
    const remove = (): void => {
      useWorkbenchStore.getState().removeToast(id)
    }

    useWorkbenchStore.getState().pushToast({
      id,
      level: opts.level ?? "info",
      title: opts.title,
      body: opts.body,
    })

    const timer = setTimeout(remove, opts.timeout ?? 3000)
    return {
      dismiss: () => {
        clearTimeout(timer)
        remove()
      },
    }
  },
  notify: (opts: NotifyOptions): NotifyHandle => {
    const level = opts.level ?? "info"
    const id = pushNotification(level, opts.title, opts.body)

    if (opts.silent !== true && !useWorkbenchStore.getState().notificationsOpen) {
      useWorkbenchStore.getState().pushPeek({
        id,
        level,
        title: opts.title,
        body: opts.body,
      })
      setTimeout(() => {
        useWorkbenchStore.getState().removePeek(id)
      }, PEEK_DURATION)
    }

    return {
      id,
      dismiss: () => dismissNotification(id),
    }
  },
  alert: (opts: AlertOptions): Promise<boolean> => new Promise<boolean>((resolve) => {
    const id = nextId("alert")
    pendingAlerts.set(id, resolve)
    useWorkbenchStore.getState().pushAlert({
      id,
      title: opts.title,
      body: opts.body,
      confirmText: opts.confirmText ?? "确定",
      cancelText: opts.cancelText ?? "取消",
      danger: opts.danger === true,
    })
  }),
}

function createBindings(instanceId: string, controller: AbortController): ContextBindings {
  return {
    agent: {
      start: (owner, opts) => startAgentSession(owner, owner.access, opts),
      run: (owner, opts) => runAgentSession(owner, owner.access, opts),
      list: owner => Promise.resolve(listAgentSessions(owner)),
      focus: (_owner, sessionId) => focusSession(sessionId),
    },
    settings: { changed: applySettings },
    task: {
      create: options => createTask(instanceId, options),
    },
    host: {
      setEnabled: setPluginEnabled,
      rescan: rescanPlugins,
    },
    tab: {
      setTitle: (title) => {
        useWorkbenchStore.getState().updateTab(instanceId, { title })
      },
      setBadge: (badge) => {
        useWorkbenchStore.getState().updateTab(instanceId, { badge })
      },
      focus: () => {
        useWorkbenchStore.getState().selectTab(instanceId)
      },
      close: () => {
        void closeTab(instanceId)
      },
      guard: (fn) => {
        guards.set(instanceId, fn)
        return () => {
          guards.delete(instanceId)
        }
      },
    },
    store: storeBinding,
    notifications,
    abort: (reason) => {
      controller.abort(reason)
    },
  }
}

const loader = createPluginLoader({ bridge })

const host = new Host({
  async createModule(entry: RegistryEntry): Promise<PluginModule> {
    if (entry.source === "external") {
      if (entry.baseUrl === undefined)
        throw new ContextError("ENOENT", `plugin ${entry.manifest.id} has no artifact`)
      return loader.load({
        pluginId: entry.manifest.id,
        manifest: entry.manifest,
        baseUrl: entry.baseUrl,
        fingerprint: entry.fingerprint ?? "",
      })
    }

    const plugin = builtinPlugins.find(item => item.manifest.id === entry.manifest.id)
    if (plugin === undefined)
      throw new ContextError("ENOENT", `plugin ${entry.manifest.id} has no module`)
    return plugin.module
  },
  createContext({ record, controller, host: owner }): Context {
    const entry = owner.getPlugin(record.info.pluginId)
    if (entry === undefined)
      throw new ContextError("ENOENT", `plugin ${record.info.pluginId} is missing`)

    return createInstanceContext({
      instanceId: record.info.instanceId,
      pluginId: record.info.pluginId,
      args: record.info.args,
      source: entry.source,
      capabilities: entry.manifest.capabilities ?? [],
      signal: controller.signal,
      paths: { data: hostPaths.data, temp: hostPaths.temp, cwd: null },
      bridge,
      host: owner,
      bindings: createBindings(record.info.instanceId, controller),
    })
  },
})

for (const plugin of builtinPlugins) {
  host.register({ manifest: plugin.manifest, source: "builtin", enabled: true })
}

host.subscribe((event) => {
  const state = useWorkbenchStore.getState()
  const info = event.info

  if (event.type === "start") {
    state.upsertInstance({
      instanceId: info.instanceId,
      pluginId: info.pluginId,
      state: info.state,
      hasTab: info.hasTab,
    })
    if (info.hasTab) {
      const entry = host.getPlugin(info.pluginId)
      state.addTab({
        kind: "plugin",
        id: info.instanceId,
        pluginId: info.pluginId,
        title: entry?.manifest.name ?? info.pluginId,
        badge: null,
        icon: entry?.manifest.icon ?? null,
      })
    }
    return
  }

  if (event.type === "update") {
    state.upsertInstance({
      instanceId: info.instanceId,
      pluginId: info.pluginId,
      state: info.state,
      hasTab: info.hasTab,
    })

    if (info.state === "failed") {
      const name = host.getPlugin(info.pluginId)?.manifest.name ?? info.pluginId
      void notifications.notify({
        level: "error",
        title: `实例出错: ${name}`,
        body: event.error,
      })
    }
    return
  }

  state.removeInstance(info.instanceId)
  state.removeTab(info.instanceId)
  guards.delete(info.instanceId)
  releaseTasks(info.instanceId)
  void releaseOwnerSessions(info.instanceId)
  for (const [id, entry] of agentTasks) {
    if (entry.instanceId === info.instanceId)
      agentTasks.delete(id)
  }
})

const pageContext: PageContext = {
  notify: opts => notifHost(opts.level ?? "info", opts.title, opts.body),
  alert: opts => confirmHost({
    title: opts.title,
    body: opts.body,
    confirmText: opts.confirmText,
    cancelText: opts.cancelText,
    danger: opts.danger,
  }),
  host: {
    settings: loadSettings,
    patchSettings: updateSettings,
    plugins: async () => host.listPlugins().map(entry => ({
      ...entry.manifest,
      source: entry.source,
      enabled: entry.enabled,
      loaded: true,
    })),
    setPluginEnabled,
    info: async () => {
      const paths = await bridge.host.paths()
      return {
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
      }
    },
    openPath: kind => bridge.host.paths().then(paths => bridge.host.openPath(paths[kind])),
    restart: () => restartHost(),
    quit: () => quitHost(),
  },
  credentials: {
    load: () => loadCredentials(),
    save: (provider, key) => saveCredential(provider, key),
    remove: provider => removeCredential(provider),
    probe: () => probeActiveProviders(),
    open: () => openAgentDir(),
  },
}

async function loadStore(): Promise<void> {
  const entries = await bridge.fs.list(hostPaths.data).catch(() => [])
  for (const entry of entries) {
    if (entry.kind !== "file" || !entry.name.endsWith(".json"))
      continue
    const scope = entry.name.slice(0, -5)
    if (scope === "")
      continue
    const value = await bridge.store.read(scope).catch(() => ({}))
    storeData.set(scope, new Map(Object.entries(value)))
  }
}

function watchGlobalErrors(): void {
  if (globalErrorsWatched)
    return

  globalErrorsWatched = true

  window.addEventListener("unhandledrejection", (event) => {
    const reason: unknown = event.reason
    log.error("unhandled rejection", reason)
    void notifications.notify({
      level: "error",
      title: "未捕获异常",
      body: reason instanceof Error
        ? reason.message
        : String(reason),
    })
  })

  window.addEventListener("error", (event) => {
    log.error("uncaught error", event.error ?? event.message)
  })
}

function tabOf(owner: { pluginId: string } | null, id: string): { kind: "plugin" | "page", pluginId?: string } | null {
  const tab = useWorkbenchStore.getState().tabs.find(item => item.id === id)
  if (tab === undefined)
    return null
  if (owner === null)
    return tab
  if (tab.kind !== "plugin" || tab.pluginId !== owner.pluginId)
    return null
  return tab
}

export async function initRuntime(): Promise<void> {
  watchGlobalErrors()

  configureAgentTools({
    listInstances: async (owner) => {
      const instances = await Promise.resolve(host.listInstances(owner === null
        ? {}
        : { pluginId: owner.pluginId }))
      return instances.map(item => ({
        instanceId: item.instanceId,
        pluginId: item.pluginId,
        state: item.state,
      }))
    },
    listPlugins: async (owner) => {
      const entries = host.listPlugins()
      const visible = owner === null
        ? entries
        : entries.filter(entry => entry.manifest.id === owner.pluginId)
      return visible.map(entry => ({
        id: entry.manifest.id,
        name: entry.manifest.name,
        version: entry.manifest.version,
        source: entry.source,
        enabled: entry.enabled,
      }))
    },
    capabilitiesOf: pluginId => host.getPlugin(pluginId)?.manifest.capabilities ?? [],
    startInstance: async (pluginId, payload) => {
      const result = await host.start(pluginId, payload)
      return result.instanceId
    },
    stopInstance: id => host.stop(id),
    notify: (level, title, body) => notifHost(level, title, body),
    toast: (level, title, body) => {
      void notifications.toast({ level, title, body })
    },
    setPluginEnabled,
    rescanPlugins,
    removePlugin: async (pluginId) => {
      await requireManager().remove(pluginId)
    },
    storeGet: (pluginId, key) => storeBinding.get(`plugin:${pluginId}`, key),
    storeSet: (pluginId, key, value) => storeBinding.set(`plugin:${pluginId}`, key, value),
    confirm: (_title, body) => confirmHost({ title: "agent 请求执行操作", body }),
    guide: () => pluginGuide(hostVersion),
    createTemplate: async (id, name, ui) => {
      const files = createPluginFiles({ id, name, hostApi: hostVersion, ui })
      const base = `${hostPaths.root}/agent/workspace`

      for (const file of files) {
        const target = `${base}/${file.path}`
        const dir = target.slice(0, target.lastIndexOf("/"))
        await bridge.fs.mkdir(dir, { recursive: true })
        await bridge.fs.writeText(target, file.content)
      }

      return [
        `Created the ${id} skeleton:`,
        ...files.map(file => `- ${file.path}`),
      ].join("\n")
    },
    buildPlugin: async (dir) => {
      const result = await bridge.agent.buildPlugin(dir)
      if (result.code !== 0) {
        const detail = result.stderr.trim().slice(-800)
        throw new Error(`Build failed (code ${result.code}): ${detail}`)
      }

      const warnings = result.stderr.trim()
      return [
        `Build passed: ${hostPaths.root}/agent/workspace/${dir}/dist`,
        warnings === ""
          ? "No build warnings"
          : `Build output:\n${warnings.slice(-800)}`,
        "The artifact is ready; install it with iotabox_plugin_install",
      ].join("\n")
    },
    installPlugin: async (dir) => {
      if (pluginManager === null)
        throw new Error("Plugin manager is not ready")

      const dist = `${hostPaths.root}/agent/workspace/${dir}/dist`
      const manifest = await inspectPlugin(dist)
      const existing = pluginManager.list().find(item => item.id === manifest.id)
      if (existing !== undefined && existing.source === "builtin")
        throw new Error(`Plugin ${manifest.id} collides with a builtin plugin`)

      const action = existing === undefined
        ? "install"
        : "update"
      if (!await confirmPluginInstall({ dir: dist, manifest, action })) {
        throw new Error(`The user cancelled the ${action === "update"
          ? "update"
          : "install"}`)
      }

      const plugins = action === "update"
        ? await pluginManager.update(manifest.id)
        : await pluginManager.install({ source: `dir:${dist}`, mode: "copied" })
      const installed = plugins.filter(item => item.loaded && item.id === manifest.id)
      if (installed.length === 0) {
        const broken = plugins.find(item => item.error !== undefined)
        throw new Error(`Install failed: ${broken?.error ?? "unknown reason"}`)
      }
      return installed
        .map(item => `${action === "update"
          ? "Updated"
          : "Installed"} ${item.id} ${item.version} (${item.hostApi})`)
        .join("\n")
    },
    listTabs: owner => useWorkbenchStore.getState().tabs.filter(tab => tabOf(owner, tab.id) !== null).map(tab => ({ id: tab.id, title: tab.title, kind: tab.kind })),
    focusTab: (owner, id) => {
      if (tabOf(owner, id) === null)
        throw new Error(`No such tab: ${id}`)
      useWorkbenchStore.getState().selectTab(id)
    },
    closeTab: async (owner, id) => {
      if (tabOf(owner, id) === null)
        throw new Error(`No such tab: ${id}`)
      await closeTab(id)
    },
    taskCreate: (owner, session, options) => {
      const scope = owner?.instanceId ?? `agent-session:${session}`
      const handle = createTask(scope, options)
      agentTaskSequence += 1
      const id = `agent-task-${agentTaskSequence}`
      agentTasks.set(id, { handle, instanceId: scope })
      return id
    },
    taskPatch: (id, patch) => {
      const entry = agentTasks.get(id)
      if (entry === undefined)
        throw new Error(`没有任务: ${id}`)
      if (patch.title !== undefined)
        entry.handle.setTitle(patch.title)
      if (patch.detail !== undefined)
        entry.handle.setDetail(patch.detail)
      if (patch.progress !== undefined)
        entry.handle.setProgress(patch.progress)
    },
    taskFinish: (id, failed) => {
      const entry = agentTasks.get(id)
      if (entry === undefined)
        throw new Error(`没有任务: ${id}`)
      agentTasks.delete(id)
      if (failed)
        entry.handle.fail()
      else
        entry.handle.finish()
    },
  })

  await installAgentToolBridge().catch((error: unknown) => {
    log.warn("agent tool bridge unavailable", error)
    return () => undefined
  })

  try {
    const paths = await bridge.host.paths()
    hostVersion = paths.version
    Object.assign(hostPaths, {
      root: paths.root,
      data: paths.data,
      plugins: paths.plugins,
      logs: paths.logs,
      temp: paths.temp,
    })
    initSnapshot(paths.root)
    await loadStore()
  }
  catch (error) {
    log.warn("runtime init failed, running with in-memory store", error)
  }

  const manager = createPluginManager({
    host,
    bridge,
    rootPath: hostPaths.root,
    pluginsPath: hostPaths.plugins,
    hostVersion,
    release: loader.release,
    onChange: (plugins) => {
      useWorkbenchStore.getState().setPlugins(plugins)
    },
  })
  pluginManager = manager

  let settings: HostSettings | null = null
  try {
    settings = await loadSettings()
  }
  catch (error) {
    log.warn("load settings failed", error)
  }

  await manager.load().catch((error: unknown) => {
    log.warn("load external plugins failed", error)
  })

  if (settings !== null) {
    for (const id of settings.plugins.disabled) {
      try {
        host.setPluginEnabled(id, false)
      }
      catch (error) {
        log.warn("skip unknown disabled plugin", id, error)
      }
    }
  }

  const restored = await restoreSnapshot({
    hasPlugin: (pluginId) => {
      const entry = host.getPlugin(pluginId)
      return entry !== undefined && entry.enabled
    },
    startPlugin: async (pluginId, args) => {
      await host.start(pluginId, args)
    },
    openPage,
  }).catch((error: unknown) => {
    log.warn("restore snapshot failed", error)
    return {
      plugins: new Set<string>(),
      activeTabId: null,
    }
  })

  installSnapshot({
    getArgs: tabId => host.listInstances()
      .find(item => item.instanceId === tabId)
      ?.args,
  })
  scheduleSnapshot()

  if (settings !== null) {
    for (const id of settings.startup.autostart) {
      if (restored.plugins.has(id))
        continue

      const entry = host.getPlugin(id)
      if (entry === undefined || !entry.enabled || entry.manifest.ui !== true)
        continue

      await host.start(id).catch((error: unknown) => {
        log.warn("autostart failed", id, error)
      })
    }
  }

  if (restored.activeTabId !== null) {
    const tab = useWorkbenchStore.getState().tabs.find(item => item.id === restored.activeTabId)
    if (tab !== undefined)
      useWorkbenchStore.getState().selectTab(tab.id)
  }

  try {
    await bridge.window.applyChrome()
  }
  catch (error) {
    log.warn("apply window chrome failed", error)
  }
}

async function setPluginEnabled(pluginId: string, enabled: boolean): Promise<void> {
  const entry = host.getPlugin(pluginId)
  if (entry === undefined)
    throw new ContextError("ENOENT", `plugin ${pluginId} is not registered`)

  if (!enabled) {
    for (const info of host.listInstances({ pluginId }))
      await host.stop(info.instanceId, true).catch(() => undefined)
  }

  const current = await bridge.host.settings()
  const disabled = new Set(current.plugins.disabled)
  if (enabled)
    disabled.delete(pluginId)
  else
    disabled.add(pluginId)

  const autostart = enabled
    ? current.startup.autostart
    : current.startup.autostart.filter(id => id !== pluginId)

  const settings = await bridge.host.patchSettings({
    plugins: {
      disabled: [...disabled],
    },
    startup: { autostart },
  })

  host.setPluginEnabled(pluginId, enabled)
  applySettings(settings)
  await pluginManager?.rescan()
}

function requireManager(): ReturnType<typeof createPluginManager> {
  if (pluginManager === null)
    throw new ContextError("EUNAVAILABLE", "plugin manager is not ready")
  return pluginManager
}

export async function rescanPlugins(): Promise<void> {
  await requireManager().rescan()
}

export function pickPluginFolder(): Promise<string | null> {
  return bridge.dialog.pickFolder("选择插件目录")
}

export async function inspectPlugin(dir: string): Promise<PluginManifest> {
  const raw = await bridge.fs.readText(`${dir}/manifest.json`)
  const manifest = parseManifest(JSON.parse(raw))
  const audit = auditManifest(manifest, "external")
  if (audit.errors.length > 0)
    throw new ContextError("EINVAL", audit.errors.join("; "))
  checkHostApi(manifest, hostVersion)
  return manifest
}

export function installPlugin(source: string, mode: PluginInstallMode): Promise<PluginInfo[]> {
  return requireManager().install({ source, mode })
}

/** 回传 agent 安装弹窗的结果 */
export function settlePluginInstall(id: string, accepted: boolean): void {
  const resolve = pendingInstalls.get(id)
  if (resolve === undefined)
    return

  pendingInstalls.delete(id)
  useWorkbenchStore.getState().setInstallRequest(null)
  resolve(accepted)
}

/** 用与导入相同的弹窗请求用户确认安装, 附上清单与申请的能力 */
export function confirmPluginInstall(input: { dir: string, manifest: PluginManifest, action: "install" | "update" }): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const id = nextId("install")
    pendingInstalls.set(id, resolve)
    useWorkbenchStore.getState().setInstallRequest({
      phase: "confirm",
      variant: "install",
      id,
      action: input.action,
      dir: input.dir,
      manifest: input.manifest,
    })
  })
}

export function updatePlugin(pluginId: string): Promise<PluginInfo[]> {
  return requireManager().update(pluginId)
}

export function removePlugin(pluginId: string): Promise<PluginInfo[]> {
  return requireManager().remove(pluginId)
}

export function toastHost(level: NotificationLevel, title: string, body?: string): void {
  notifications.toast({ level, title, body })
}

export function notifHost(level: NotificationLevel, title: string, body?: string): void {
  pushNotification(level, title, body)
}

export function confirmHost(input: { title: string, body?: string, confirmText?: string, cancelText?: string, danger?: boolean }): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const id = nextId("alert")
    pendingAlerts.set(id, resolve)
    useWorkbenchStore.getState().pushAlert({
      id,
      title: input.title,
      body: input.body,
      confirmText: input.confirmText ?? "确定",
      cancelText: input.cancelText ?? "取消",
      danger: input.danger === true,
    })
  })
}

export function getInstance(instanceId: string): { ctx: Context, component?: PluginModule["default"] } | undefined {
  const ctx = host.getContext(instanceId)
  const module = host.getModule(instanceId)
  if (ctx === undefined || module === undefined)
    return undefined
  return { ctx, component: module.default }
}

export function resolveAlert(id: string, confirmed: boolean): void {
  const resolve = pendingAlerts.get(id)
  if (resolve === undefined)
    return

  pendingAlerts.delete(id)
  useWorkbenchStore.getState().removeAlert(id)
  resolve(confirmed)
}

export function reportInstanceError(instanceId: string, error: unknown): void {
  void host.markFailed(instanceId, error instanceof Error
    ? error.message
    : String(error))
    .catch((caught: unknown) => {
      log.warn("mark instance failed failed", instanceId, caught)
    })
}

async function flushBeforeExit(): Promise<void> {
  await flushSnapshot().catch((error: unknown) => {
    log.warn("flush snapshot failed", error)
  })
}

export async function restartHost(): Promise<void> {
  await flushBeforeExit()
  await bridge.host.restart()
}

export async function quitHost(): Promise<void> {
  await flushBeforeExit()
  await bridge.host.quit()
}

export async function openPlugin(pluginId: string): Promise<void> {
  try {
    await host.start(pluginId)
  }
  catch (error) {
    const message = error instanceof Error
      ? error.message
      : String(error)
    pushNotification("error", "启动失败", message)
  }
}

export function openPage(pageId: string): void {
  const page = pageOf(pageId)
  if (page === undefined)
    return

  const state = useWorkbenchStore.getState()
  if (page.singleton === true) {
    const existing = state.tabs.find(tab => tab.kind === "page" && tab.pageId === pageId)
    if (existing !== undefined) {
      state.selectTab(existing.id)
      return
    }
  }

  const id = page.singleton === true
    ? pageId
    : nextId(pageId)
  state.addTab({
    kind: "page",
    id,
    pageId,
    title: page.title,
    badge: null,
    icon: page.icon,
  })
}

export function getPageView(pageId: string): { page: PageContext, component: BuiltinPage["component"] } | undefined {
  const page = pageOf(pageId)
  if (page === undefined)
    return undefined
  return { page: pageContext, component: page.component }
}

function rememberClosed(entry: ClosedTab): void {
  closedTabs.push(entry)
  if (closedTabs.length > CLOSED_TAB_LIMIT)
    closedTabs.shift()
}

export async function reopenClosedTab(): Promise<void> {
  const entry = closedTabs.pop()
  if (entry === undefined)
    return

  if (entry.kind === "page") {
    if (entry.pageId !== undefined)
      openPage(entry.pageId)
    return
  }

  if (entry.pluginId === undefined)
    return

  try {
    await host.start(entry.pluginId, entry.args)
  }
  catch (error) {
    pushNotification("error", "重新打开失败", messageOf(error))
  }
}

export async function reloadTab(tabId: string): Promise<void> {
  const tab = useWorkbenchStore.getState().tabs.find(item => item.id === tabId)
  if (tab?.kind !== "plugin")
    return

  const pluginId = tab.pluginId
  const args = host.listInstances({ pluginId })
    .find(item => item.instanceId === tabId)
    ?.args

  await closeTab(tabId)
  if (useWorkbenchStore.getState().tabs.some(item => item.id === tabId))
    return

  try {
    await host.start(pluginId, args)
  }
  catch (error) {
    pushNotification("error", "重启标签失败", messageOf(error))
  }
}

export async function closeTab(tabId: string): Promise<void> {
  const tab = useWorkbenchStore.getState().tabs.find(item => item.id === tabId)
  if (tab?.kind === "page") {
    rememberClosed({ kind: "page", pageId: tab.pageId })
    useWorkbenchStore.getState().removeTab(tabId)
    return
  }

  const guard = guards.get(tabId)
  if (guard !== undefined) {
    const allowed = await Promise.resolve(guard()).catch(() => false)
    if (!allowed)
      return
  }

  if (tab?.kind === "plugin") {
    const args = host.listInstances({ pluginId: tab.pluginId })
      .find(item => item.instanceId === tabId)
      ?.args
    rememberClosed({ kind: "plugin", pluginId: tab.pluginId, args })
  }

  guards.delete(tabId)
  try {
    await host.stop(tabId)
  }
  catch {
    useWorkbenchStore.getState().removeTab(tabId)
    useWorkbenchStore.getState().removeInstance(tabId)
  }
}

configureKeyboardActions({
  closeTab: (tabId) => {
    void closeTab(tabId)
  },
  toggleSidebar,
  openSettings: () => openPage("settings"),
  reopenTab: () => {
    void reopenClosedTab()
  },
  reloadTab: (tabId) => {
    void reloadTab(tabId)
  },
  toggleFullscreen: () => {
    void toggleFullscreenWindow()
  },
})

configureKeyboardErrorHandler((accelerator, error) => {
  void notifications.notify({
    level: "error",
    title: "全局热键注册失败",
    body: `${accelerator}: ${error instanceof Error
      ? error.message
      : String(error)}`,
  })
})
