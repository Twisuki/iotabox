import type { Host } from "@iotabox/core"
import type { HostSettings } from "@iotabox/types"
import { log } from "@/logger"
import { useWorkbenchStore } from "@/stores/workbench"
import { createPluginManager } from "../plugins"
import { loadSettings } from "../settings"
import { initSnapshot, installSnapshot, restoreSnapshot, scheduleSnapshot } from "../snapshot"
import { bindPluginManager } from "./plugin-admin"
import { bridge, getHostVersion, hostPaths, setHostVersion } from "./state"
import { loadStore } from "./store"

/** 解析宿主路径并载入持久化 store */
export async function bootPaths(): Promise<void> {
  try {
    const paths = await bridge.host.paths()
    setHostVersion(paths.version)
    Object.assign(hostPaths, {
      root: paths.root,
      builtinPlugins: paths.builtinPlugins,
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
}

/** 创建插件管理器, 载入外部插件并应用禁用列表 */
export async function bootPlugins(host: Host, release: (pluginId: string) => void): Promise<HostSettings | null> {
  const manager = createPluginManager({
    host,
    bridge,
    rootPath: hostPaths.root,
    pluginsPath: hostPaths.plugins,
    hostVersion: getHostVersion(),
    release,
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

  return settings
}

/** 恢复上次工作区, 注册快照写入, 处理自启动 */
export async function bootWorkspace(host: Host, openPage: (pageId: string) => void, settings: HostSettings | null): Promise<void> {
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
    const state = useWorkbenchStore.getState()
    if (state.tabs.some(item => item.id === restored.activeTabId))
      state.selectTab(restored.activeTabId)
  }
}
