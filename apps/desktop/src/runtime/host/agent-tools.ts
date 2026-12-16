import type { StoreBinding } from "@iotabox/context"
import type { Host } from "@iotabox/core"
import type { PluginManifest } from "@iotabox/types"
import type { AgentToolDeps } from "../agent/tools"
import type { PluginManager } from "../plugins"
import { useWorkbenchStore } from "@/stores/workbench"
import { pluginGuide } from "../agent/guide"
import { createPluginFiles } from "../agent/template"
import { createTask } from "../tasks"
import { confirmHost, confirmPluginInstall, notifHost, notifications } from "./notifications"
import { bridge, getHostVersion, hostPaths } from "./state"

interface TaskEntry {
  handle: ReturnType<typeof createTask>
  instanceId: string
}

const agentTasks = new Map<string, TaskEntry>()
let agentTaskSequence = 0

export interface AgentToolsInput {
  host: Host
  tabOf: (owner: { pluginId: string } | null, id: string) => unknown
  closeTab: (id: string) => Promise<void>
  setPluginEnabled: (id: string, enabled: boolean) => Promise<void>
  rescanPlugins: () => Promise<void>
  inspectPlugin: (dir: string) => Promise<PluginManifest>
  manager: () => PluginManager | null
  storeBinding: StoreBinding
}

/** 释放实例名下的 agent 任务 */
export function releaseAgentTasks(instanceId: string): void {
  for (const [id, entry] of agentTasks) {
    if (entry.instanceId === instanceId)
      agentTasks.delete(id)
  }
}

/** 组装 agent 工具执行所需的宿主能力 */
export function createAgentTools(input: AgentToolsInput): AgentToolDeps {
  const { host, tabOf, closeTab, setPluginEnabled, rescanPlugins, inspectPlugin, manager, storeBinding } = input

  const requireManager = (): PluginManager => {
    const instance = manager()
    if (instance === null)
      throw new Error("Plugin manager is not ready")
    return instance
  }

  return {
    listInstances: async (owner) => {
      const instances = host.listInstances(owner === null
        ? {}
        : { pluginId: owner.pluginId })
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
    guide: () => pluginGuide(getHostVersion()),
    createTemplate: async (id, name, ui, widget) => {
      const files = createPluginFiles({
        id,
        name,
        hostApi: getHostVersion(),
        ui,
        widget,
      })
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
      const pluginsManager = requireManager()
      const dist = `${hostPaths.root}/agent/workspace/${dir}/dist`
      const manifest = await inspectPlugin(dist)
      const existing = pluginsManager.list().find(item => item.id === manifest.id)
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
        ? await pluginsManager.update(manifest.id)
        : await pluginsManager.install({ source: `dir:${dist}`, mode: "copied" })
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
        throw new Error(`Unknown task: ${id}`)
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
        throw new Error(`Unknown task: ${id}`)
      agentTasks.delete(id)
      if (failed)
        entry.handle.fail()
      else
        entry.handle.finish()
    },
  }
}
