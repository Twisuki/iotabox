import type { RegistryEntry } from "@iotabox/core"
import type { Context, HostSettings, PluginModule } from "@iotabox/types"
import { createContext as createInstanceContext } from "@iotabox/context"
import { Host } from "@iotabox/core"
import {

  ContextError,

} from "@iotabox/types"
import { log } from "@/logger"
import { useWorkbenchStore } from "@/stores/workbench"
import { releaseOwnerSessions } from "./agent/manager"
import { configureAgentTools, installAgentToolBridge } from "./agent/tools"
import { builtinPlugins } from "./builtin"
import { createAccess } from "./host/access"
import { createAgentTools, releaseAgentTasks } from "./host/agent-tools"
import { createBindings } from "./host/bindings"
import { watchGlobalErrors } from "./host/errors"
import { quitHost, restartHost } from "./host/exit"
import { notifications, pushNotification } from "./host/notifications"
import { createPageContext } from "./host/page-context"
import { bindPluginManager, currentManager, inspectPlugin, rescanPlugins, setPluginEnabled as setPluginEnabledOn } from "./host/plugin-admin"
import { bridge, getHostVersion, hostPaths, setHostVersion } from "./host/state"
import { loadStore, storeBinding } from "./host/store"
import { createTabs, tabGuards } from "./host/tabs"
import { configureKeyboardActions, configureKeyboardErrorHandler } from "./keyboard"
import { createPluginLoader } from "./loader"
import { createPluginManager } from "./plugins"
import { loadSettings, toggleSidebar } from "./settings"
import { initSnapshot, installSnapshot, restoreSnapshot, scheduleSnapshot } from "./snapshot"
import { releaseTasks } from "./tasks"
import { toggleFullscreenWindow } from "./window"

let closeTabLater: (id: string) => Promise<void> = () => Promise.resolve()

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
      bindings: createBindings(owner, record.info.instanceId, controller, closeTabLater),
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
  tabGuards.delete(info.instanceId)
  releaseTasks(info.instanceId)
  void releaseOwnerSessions(info.instanceId)
  releaseAgentTasks(info.instanceId)
})

const access = createAccess(host)

const pageContext = createPageContext({
  host,
  restart: restartHost,
  quit: quitHost,
})

const tabs = createTabs({
  start: (pluginId, args) => host.start(pluginId, args),
  stop: instanceId => host.stop(instanceId),
  argsOf: instanceId => host.listInstances()
    .find(item => item.instanceId === instanceId)
    ?.args,
  pageContext,
  notifyError: (title, body) => pushNotification("error", title, body),
})

closeTabLater = id => tabs.closeTab(id)

export async function initRuntime(): Promise<void> {
  watchGlobalErrors()

  configureAgentTools(createAgentTools({
    host,
    tabOf: tabs.tabOf,
    closeTab: id => tabs.closeTab(id),
    setPluginEnabled: (pluginId, enabled) => setPluginEnabledOn(host, pluginId, enabled),
    rescanPlugins,
    inspectPlugin,
    manager: currentManager,
    storeBinding,
  }))

  await installAgentToolBridge().catch((error: unknown) => {
    log.warn("agent tool bridge unavailable", error)
    return () => undefined
  })

  try {
    const paths = await bridge.host.paths()
    setHostVersion(paths.version)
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
    hostVersion: getHostVersion(),
    release: loader.release,
    onChange: (plugins) => {
      useWorkbenchStore.getState().setPlugins(plugins)
    },
  })
  bindPluginManager(manager)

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
    openPage: tabs.openPage,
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

configureKeyboardActions({
  closeTab: (tabId) => {
    void tabs.closeTab(tabId)
  },
  toggleSidebar,
  openSettings: () => tabs.openPage("settings"),
  reopenTab: () => {
    void tabs.reopenClosedTab()
  },
  reloadTab: (tabId) => {
    void tabs.reloadTab(tabId)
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

export { quitHost, restartHost } from "./host/exit"
export { confirmHost, notifHost, resolveAlert, settlePluginInstall, toastHost } from "./host/notifications"
export { inspectPlugin, installPlugin, pickPluginFolder, removePlugin, rescanPlugins, updatePlugin } from "./host/plugin-admin"

export const getInstance = (instanceId: string) => access.getInstance(instanceId)
export const reportInstanceError = (instanceId: string, error: unknown): void => access.reportInstanceError(instanceId, error)

export const closeTab = (tabId: string): Promise<void> => tabs.closeTab(tabId)
export const reopenClosedTab = (): Promise<void> => tabs.reopenClosedTab()
export const reloadTab = (tabId: string): Promise<void> => tabs.reloadTab(tabId)
export const openPage = (pageId: string): void => tabs.openPage(pageId)
export const openPlugin = (pluginId: string): Promise<void> => tabs.openPlugin(pluginId)
export const getPageView = (pageId: string) => tabs.getPageView(pageId)
