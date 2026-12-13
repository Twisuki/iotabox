import type { AgentTool } from "./types"
import { requireDeps, text } from "./deps"

export const TOOLS: Record<string, AgentTool> = {
  "plugins.list": {
    capability: "registry:self",
    approval: false,
    run: async (owner) => {
      const plugins = await requireDeps().listPlugins(owner)
      if (plugins.length === 0)
        return "No plugins"
      return plugins
        .map(item => `${item.id} ${item.name} ${item.version} ${item.source}${item.enabled ? "" : " (disabled)"}`)
        .join("\n")
    },
  },
  "instances.list": {
    capability: "registry:self",
    approval: false,
    run: async (owner) => {
      const instances = await requireDeps().listInstances(owner)
      if (instances.length === 0)
        return "No running instances"
      return instances
        .map(item => `${item.pluginId} ${item.instanceId} ${item.state}`)
        .join("\n")
    },
  },
  "instances.start": {
    capability: "instances:start",
    approval: true,
    run: async (_owner, args) => {
      const pluginId = text(args.plugin, "plugin")
      const payload = args.payload ?? null
      const instanceId = await requireDeps().startInstance(pluginId, payload)
      return `Started ${pluginId} (instance ${instanceId}). Launcher-style plugins report success or failure through a notification, so do not poll the process`
    },
  },
  "instances.stop": {
    capability: "instances:stop",
    approval: true,
    run: async (_owner, args) => {
      const instanceId = text(args.instance, "instance")
      await requireDeps().stopInstance(instanceId)
      return `Stopped instance ${instanceId}`
    },
  },
  "notify": {
    capability: "notify",
    approval: false,
    run: async (_owner, args) => {
      const title = text(args.title, "title")
      const body = typeof args.body === "string"
        ? args.body
        : undefined
      const level = args.level === "success" || args.level === "warn" || args.level === "error"
        ? args.level
        : "info"
      requireDeps().notify(level, title, body)
      return "Notification sent"
    },
  },
  "toast": {
    capability: "toast",
    approval: false,
    run: async (_owner, args) => {
      const title = text(args.title, "title")
      const body = typeof args.body === "string"
        ? args.body
        : undefined
      const level = args.level === "success" || args.level === "warn" || args.level === "error"
        ? args.level
        : "info"
      requireDeps().toast(level, title, body)
      return "Toast shown"
    },
  },
  "launch": {
    capability: "instances:start",
    approval: true,
    run: async (_owner, args) => {
      const command = text(args.command, "command")
      const payload: Record<string, unknown> = { command }
      if (Array.isArray(args.args))
        payload.args = args.args
      if (typeof args.cwd === "string")
        payload.cwd = args.cwd
      if (args.env !== null && typeof args.env === "object")
        payload.env = args.env
      if (typeof args.name === "string")
        payload.name = args.name

      const instanceId = await requireDeps().startInstance("launcher", payload)
      return `Started ${typeof args.name === "string"
        ? args.name
        : command} through launcher, instance ${instanceId}`
    },
  },
  "guide": {
    capability: null,
    approval: false,
    run: async () => requireDeps().guide(),
  },
  "plugin.template": {
    capability: null,
    approval: false,
    run: async (_owner, args) => {
      const id = text(args.id, "id")
      const name = typeof args.name === "string" && args.name !== ""
        ? args.name
        : id
      return await requireDeps().createTemplate(id, name, args.ui === true)
    },
  },
  "plugin.build": {
    capability: "host:manage",
    approval: false,
    run: async (_owner, args) => {
      const dir = text(args.dir, "dir")
      return await requireDeps().buildPlugin(dir)
    },
  },
  "plugin.install": {
    capability: "host:manage",
    approval: false,
    run: async (_owner, args) => {
      const dir = text(args.dir, "dir")
      return await requireDeps().installPlugin(dir)
    },
  },
  "plugins.setEnabled": {
    capability: "host:manage",
    approval: true,
    run: async (_owner, args) => {
      const pluginId = text(args.plugin, "plugin")
      const enabled = args.enabled !== false
      await requireDeps().setPluginEnabled(pluginId, enabled)
      return `${enabled ? "Enabled" : "Disabled"} plugin ${pluginId}`
    },
  },
  "plugins.remove": {
    capability: "host:manage",
    approval: true,
    run: async (_owner, args) => {
      const pluginId = text(args.plugin, "plugin")
      await requireDeps().removePlugin(pluginId)
      return `Removed plugin ${pluginId}`
    },
  },
  "plugins.rescan": {
    capability: "host:manage",
    approval: true,
    run: async () => {
      await requireDeps().rescanPlugins()
      return "Rescanned the plugin directory"
    },
  },
  "store.get": {
    capability: "store:plugin",
    approval: false,
    run: async (owner, args) => {
      if (owner === null)
        throw new Error("Host sessions have no plugin-scoped store")
      const key = text(args.key, "key")
      const value = requireDeps().storeGet(owner.pluginId, key)
      if (value === undefined)
        return `${owner.pluginId} has no key ${key}`
      return JSON.stringify(value)
    },
  },
  "tabs.list": {
    capability: "tab:control",
    approval: false,
    run: async (owner) => {
      const tabs = requireDeps().listTabs(owner)
      if (tabs.length === 0)
        return "No open tabs"
      return tabs
        .map(item => `${item.id} ${item.kind} ${item.title}`)
        .join("\n")
    },
  },
  "tab.focus": {
    capability: "tab:control",
    approval: false,
    run: async (owner, args) => {
      const id = text(args.tab, "tab")
      requireDeps().focusTab(owner, id)
      return `Focused ${id}`
    },
  },
  "tab.close": {
    capability: "tab:control",
    approval: true,
    run: async (owner, args) => {
      const id = text(args.tab, "tab")
      await requireDeps().closeTab(owner, id)
      return `Closed ${id}`
    },
  },
  "task.create": {
    capability: "task:control",
    approval: false,
    run: async (owner, args, session) => {
      const id = requireDeps().taskCreate(owner, session, {
        title: text(args.title, "title"),
        detail: typeof args.detail === "string"
          ? args.detail
          : undefined,
        progress: typeof args.progress === "number"
          ? { value: args.progress }
          : undefined,
      })
      return `Created task ${id}`
    },
  },
  "task.update": {
    capability: "task:control",
    approval: false,
    run: async (_owner, args) => {
      const id = text(args.task, "task")
      const progress = typeof args.progress === "number"
        ? { value: args.progress }
        : args.progress === null
          ? null
          : undefined
      requireDeps().taskPatch(id, {
        title: typeof args.title === "string"
          ? args.title
          : undefined,
        detail: typeof args.detail === "string" || args.detail === null
          ? args.detail as string | null
          : undefined,
        progress,
      })
      return `Updated task ${id}`
    },
  },
  "task.finish": {
    capability: "task:control",
    approval: false,
    run: async (_owner, args) => {
      const id = text(args.task, "task")
      requireDeps().taskFinish(id, args.failed === true)
      return `Finished task ${id}`
    },
  },
  "store.set": {
    capability: "store:plugin",
    approval: false,
    run: async (owner, args) => {
      if (owner === null)
        throw new Error("Host sessions have no plugin-scoped store")
      const key = text(args.key, "key")
      requireDeps().storeSet(owner.pluginId, key, args.value)
      return `Wrote ${key} for ${owner.pluginId}`
    },
  },
}
