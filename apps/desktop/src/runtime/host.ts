import type { InstanceDriver, RegistryEntry } from "@iotabox/core"
import type { Context, PluginDefinition } from "@iotabox/types"
import type { PluginDescriptor } from "./sandbox/descriptor"
import { createContext as createInstanceContext } from "@iotabox/context"
import { Host } from "@iotabox/core"
import {

  ContextError,

} from "@iotabox/types"
import { log } from "@/logger"
import { usePluginIconStore } from "@/stores/plugin-icon"
import { useWorkbenchStore } from "@/stores/workbench"
import { releaseOwnerSessions } from "./agent/manager"
import { configureAgentTools, installAgentToolBridge } from "./agent/tools"
import { builtinPlugins } from "./builtin"
import { createAccess } from "./host/access"
import { createAgentTools, releaseAgentTasks } from "./host/agent-tools"
import { createBindings } from "./host/bindings"
import { bootPaths, bootPlugins, bootWorkspace } from "./host/boot"
import { bindDescriptorHost, describePlugin, invalidateDescriptor as invalidateDescriptorCache } from "./host/descriptor"
import { installEndpointRegistry } from "./host/endpoints"
import { watchGlobalErrors } from "./host/errors"
import { quitHost, restartHost } from "./host/exit"
import { removeLiveInstance, setLiveInstance } from "./host/live"
import { trackNet } from "./host/net"
import { notifications, pushNotification } from "./host/notifications"
import { createPageContext } from "./host/page-context"
import { currentManager, inspectPlugin, rescanPlugins, setPluginEnabled as setPluginEnabledOn } from "./host/plugin-admin"
import { trackProcesses } from "./host/process"
import { bridge, hostPaths } from "./host/state"
import { storeBinding } from "./host/store"
import { createTabs, uiGuards } from "./host/tabs"
import { configureKeyboardActions, configureKeyboardErrorHandler } from "./keyboard"
import { createPluginLoader } from "./loader"
import { toggleSidebar } from "./settings"
import { releaseTasks } from "./tasks"
import { toggleFullscreenWindow } from "./window"

let closeTabLater: (id: string) => Promise<void> = () => Promise.resolve()

const loader = createPluginLoader({ bridge })

function rememberIcon(pluginId: string, definition: PluginDefinition): void {
  if (definition.icon !== undefined)
    usePluginIconStore.getState().setPluginIcon(pluginId, definition.icon)
}

async function loadDefinition(entry: RegistryEntry): Promise<PluginDefinition> {
  if (entry.source === "external") {
    if (entry.baseUrl === undefined)
      throw new ContextError("ENOENT", `plugin ${entry.manifest.id} has no artifact`)
    const definition = await loader.load({
      pluginId: entry.manifest.id,
      manifest: entry.manifest,
      baseUrl: entry.baseUrl,
      fingerprint: entry.fingerprint ?? "",
    })
    rememberIcon(entry.manifest.id, definition)
    return definition
  }

  const plugin = builtinPlugins.find(item => item.manifest.id === entry.manifest.id)
  if (plugin === undefined)
    throw new ContextError("ENOENT", `plugin ${entry.manifest.id} has no module`)
  rememberIcon(entry.manifest.id, plugin.definition)
  return plugin.definition
}

const host = new Host({
  async createDriver(entry: RegistryEntry, { record, controller, host: owner }): Promise<InstanceDriver> {
    const definition = await loadDefinition(entry)
    if (record.info.surface === "widget" && definition.widget?.every(item => item.id !== record.info.widgetId))
      throw new ContextError("ENOENT", `plugin ${entry.manifest.id} has no widget ${record.info.widgetId}`)

    const ctx: Context = createInstanceContext({
      instanceId: record.info.instanceId,
      pluginId: record.info.pluginId,
      surface: record.info.surface,
      widgetId: record.info.widgetId,
      args: record.info.args,
      source: entry.source,
      capabilities: entry.manifest.capabilities ?? [],
      signal: controller.signal,
      paths: { data: hostPaths.data, temp: hostPaths.temp, cwd: null },
      bridge,
      host: owner,
      bindings: createBindings(owner, record.info, controller, closeTabLater),
    })
    setLiveInstance(record.info.instanceId, { ctx, definition, widgetId: record.info.widgetId })

    return {
      init: async () => {
        const init = await definition.hooks?.onInit?.(ctx)
        if (typeof init === "object" && init !== null && "abort" in init)
          return { abort: true }
      },
      mount: async () => {
        await definition.hooks?.onMount?.(ctx)
      },
      reactivate: async (args) => {
        await definition.hooks?.onReactivate?.(ctx, args)
      },
      stop: async () => {
        await definition.hooks?.onStop?.(ctx)
      },
      error: async (reason) => {
        await definition.hooks?.onError?.(ctx, reason)
      },
      dispose: () => {
        removeLiveInstance(record.info.instanceId)
      },
    }
  },
})

installEndpointRegistry(host)
trackProcesses(host)
trackNet(host)
bindDescriptorHost(host)

for (const plugin of builtinPlugins) {
  host.register({ manifest: plugin.manifest, source: "builtin", enabled: true })
  rememberIcon(plugin.manifest.id, plugin.definition)
}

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

async function closeTab(tabId: string): Promise<void> {
  await tabs.closeTab(tabId)
  tabs.ensureHome()
}

closeTabLater = id => closeTab(id)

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
  tabs.ensureHome()
  uiGuards.delete(info.instanceId)
  releaseTasks(info.instanceId)
  void releaseOwnerSessions(info.instanceId)
  releaseAgentTasks(info.instanceId)
})

export async function initRuntime(): Promise<void> {
  watchGlobalErrors()

  configureAgentTools(createAgentTools({
    host,
    tabOf: tabs.tabOf,
    closeTab: id => closeTab(id),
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

  await bootPaths()
  const settings = await bootPlugins(host, loader.release)
  await bootWorkspace(host, tabs.openPage, settings)
  tabs.ensureHome()

  try {
    await bridge.window.applyChrome()
  }
  catch (error) {
    log.warn("apply window chrome failed", error)
  }
}

configureKeyboardActions({
  closeTab: (tabId) => {
    void closeTab(tabId)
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

export { closeTab }
export const reopenClosedTab = (): Promise<void> => tabs.reopenClosedTab()
export const reloadTab = (tabId: string): Promise<void> => tabs.reloadTab(tabId)
export const openPage = (pageId: string): void => tabs.openPage(pageId)
export const openPlugin = (pluginId: string): Promise<void> => tabs.openPlugin(pluginId)
export const getPageView = (pageId: string) => tabs.getPageView(pageId)

export const descriptorOf = (pluginId: string): Promise<PluginDescriptor> => describePlugin(pluginId)
export const invalidateDescriptor = (pluginId?: string): void => invalidateDescriptorCache(pluginId)
export { runWidgetAction, widgetActionEnabled } from "./host/widget-actions"

/** 启动一个小组件实例, 返回实例 id; 同一摆放重复调用复用同一实例 */
export async function openWidget(pluginId: string, widgetId: string, placementId: string, modes: Record<string, string>, config: unknown): Promise<string> {
  const result = await host.startWidget(pluginId, {
    widgetId,
    placementId,
    modes,
    config,
  })
  return result.instanceId
}

export function closeWidget(placementId: string): Promise<void> {
  return host.stopWidget(placementId)
}
