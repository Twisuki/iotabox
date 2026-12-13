import type { AgentToolReply, AgentToolRequest } from "@iotabox/bridge"
import type { DeclaredCapability } from "@iotabox/types"
import { createBridge } from "@iotabox/bridge"
import { log } from "@/logger"
import { sessionMeta } from "./manager"

const bridge = createBridge()

export interface AgentToolOwner {
  instanceId: string
  pluginId: string
}

export interface AgentTabInfo {
  id: string
  title: string
  kind: "plugin" | "page"
}

export interface AgentTaskOptions {
  title: string
  detail?: string
  progress?: { value?: number, label?: string }
}

export interface AgentTaskPatch {
  title?: string
  detail?: string | null
  progress?: { value?: number, label?: string } | null
}

export interface AgentToolDeps {
  listInstances: (owner: AgentToolOwner | null) => Promise<Array<{ instanceId: string, pluginId: string, state: string }>>
  listPlugins: (owner: AgentToolOwner | null) => Promise<Array<{ id: string, name: string, version: string, source: string, enabled: boolean }>>
  capabilitiesOf: (pluginId: string) => DeclaredCapability[]
  startInstance: (pluginId: string, payload: unknown) => Promise<string>
  stopInstance: (instanceId: string) => Promise<void>
  notify: (level: "info" | "success" | "warn" | "error", title: string, body?: string) => void
  toast: (level: "info" | "success" | "warn" | "error", title: string, body?: string) => void
  setPluginEnabled: (pluginId: string, enabled: boolean) => Promise<void>
  rescanPlugins: () => Promise<void>
  removePlugin: (pluginId: string) => Promise<void>
  storeGet: (pluginId: string, key: string) => unknown
  storeSet: (pluginId: string, key: string, value: unknown) => void
  confirm: (title: string, body: string) => Promise<boolean>
  listTabs: (owner: AgentToolOwner | null) => AgentTabInfo[]
  focusTab: (owner: AgentToolOwner | null, id: string) => void
  closeTab: (owner: AgentToolOwner | null, id: string) => Promise<void>
  guide: () => string
  createTemplate: (id: string, name: string, ui: boolean) => Promise<string>
  buildPlugin: (dir: string) => Promise<string>
  installPlugin: (dir: string) => Promise<string>
  taskCreate: (owner: AgentToolOwner | null, session: string, options: AgentTaskOptions) => string
  taskPatch: (id: string, patch: AgentTaskPatch) => void
  taskFinish: (id: string, failed: boolean) => void
}

interface AgentTool {
  capability: DeclaredCapability | null
  approval: boolean
  run: (owner: AgentToolOwner | null, args: Record<string, unknown>, session: string) => Promise<string>
}

let deps: AgentToolDeps | null = null

const AUDIT_LIMIT = 300

function clip(value: string): string {
  return value.length > AUDIT_LIMIT
    ? `${value.slice(0, AUDIT_LIMIT)}...`
    : value
}

function audit(entry: {
  session: string
  tool: string
  owner: AgentToolOwner | null
  outcome: string
  code?: string
  detail?: string
}): void {
  bridge.log.write("info", "host", "agent.tool", {
    session: entry.session,
    tool: entry.tool,
    owner: entry.owner?.pluginId ?? "host",
    outcome: entry.outcome,
    code: entry.code ?? null,
    detail: entry.detail === undefined
      ? null
      : clip(entry.detail),
  })
}

/** 由宿主注入工具执行所需的宿主能力 */
export function configureAgentTools(next: AgentToolDeps): void {
  deps = next
}

function text(value: unknown, field: string): string {
  if (typeof value !== "string" || value === "")
    throw new Error(`缺少参数 ${field}`)
  return value
}

function requireDeps(): AgentToolDeps {
  if (deps === null)
    throw new Error("工具通道未就绪")
  return deps
}

const TOOLS: Record<string, AgentTool> = {
  "plugins.list": {
    capability: "registry:self",
    approval: false,
    run: async (owner) => {
      const plugins = await requireDeps().listPlugins(owner)
      if (plugins.length === 0)
        return "没有插件"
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
        return "没有运行中的实例"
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
      return `已启动 ${pluginId} (实例 ${instanceId}). 启动器类插件的成败会以通知告知, 不需要轮询进程`
    },
  },
  "instances.stop": {
    capability: "instances:stop",
    approval: true,
    run: async (_owner, args) => {
      const instanceId = text(args.instance, "instance")
      await requireDeps().stopInstance(instanceId)
      return `已停止实例 ${instanceId}`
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
      return "已发送通知"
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
      return "已弹出提示"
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
      return `已通过 launcher 启动 ${typeof args.name === "string"
        ? args.name
        : command}, 实例 ${instanceId}`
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
      return `${enabled ? "已启用" : "已禁用"}插件 ${pluginId}`
    },
  },
  "plugins.remove": {
    capability: "host:manage",
    approval: true,
    run: async (_owner, args) => {
      const pluginId = text(args.plugin, "plugin")
      await requireDeps().removePlugin(pluginId)
      return `已移除插件 ${pluginId}`
    },
  },
  "plugins.rescan": {
    capability: "host:manage",
    approval: true,
    run: async () => {
      await requireDeps().rescanPlugins()
      return "已重扫插件目录"
    },
  },
  "store.get": {
    capability: "store:plugin",
    approval: false,
    run: async (owner, args) => {
      if (owner === null)
        throw new Error("宿主会话没有插件级存储")
      const key = text(args.key, "key")
      const value = requireDeps().storeGet(owner.pluginId, key)
      if (value === undefined)
        return `${owner.pluginId} 没有键 ${key}`
      return JSON.stringify(value)
    },
  },
  "tabs.list": {
    capability: "tab:control",
    approval: false,
    run: async (owner) => {
      const tabs = requireDeps().listTabs(owner)
      if (tabs.length === 0)
        return "没有打开的标签页"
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
      return `已聚焦 ${id}`
    },
  },
  "tab.close": {
    capability: "tab:control",
    approval: true,
    run: async (owner, args) => {
      const id = text(args.tab, "tab")
      await requireDeps().closeTab(owner, id)
      return `已关闭 ${id}`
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
      return `已创建任务 ${id}`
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
      return `已更新任务 ${id}`
    },
  },
  "task.finish": {
    capability: "task:control",
    approval: false,
    run: async (_owner, args) => {
      const id = text(args.task, "task")
      requireDeps().taskFinish(id, args.failed === true)
      return `已结束任务 ${id}`
    },
  },
  "store.set": {
    capability: "store:plugin",
    approval: false,
    run: async (owner, args) => {
      if (owner === null)
        throw new Error("宿主会话没有插件级存储")
      const key = text(args.key, "key")
      requireDeps().storeSet(owner.pluginId, key, args.value)
      return `已写入 ${owner.pluginId} 的 ${key}`
    },
  },
}

function allowed(owner: AgentToolOwner | null, tool: AgentTool): boolean {
  if (tool.capability === null)
    return true
  if (owner === null)
    return true
  return deps?.capabilitiesOf(owner.pluginId).includes(tool.capability) === true
}

async function approve(tool: string, owner: AgentToolOwner | null, args: Record<string, unknown>): Promise<boolean> {
  const who = owner === null
    ? "宿主会话"
    : `插件 ${owner.pluginId}`
  const body = `工具: ${tool}\n调用方: ${who}\n参数: ${JSON.stringify(args)}`
  return requireDeps().confirm("agent 请求执行操作", body)
}

async function execute(request: AgentToolRequest): Promise<AgentToolReply> {
  const tool = TOOLS[request.tool]
  const meta = sessionMeta(request.session)
  const owner = meta?.owner ?? null

  if (tool === undefined) {
    audit({
      session: request.session,
      tool: request.tool,
      owner,
      outcome: "unknown",
    })
    return { ok: false, code: "ENOENT", text: `未知工具: ${request.tool}` }
  }

  if (meta === null || meta.token !== request.token) {
    audit({
      session: request.session,
      tool: request.tool,
      owner,
      outcome: "denied",
      code: "EPERM",
      detail: "会话或令牌无效",
    })
    return { ok: false, code: "EPERM", text: "会话或令牌无效" }
  }

  if (!allowed(meta.owner, tool)) {
    audit({
      session: request.session,
      tool: request.tool,
      owner,
      outcome: "denied",
      code: "EPERM",
      detail: `缺少 ${tool.capability ?? "该工具"}`,
    })
    return { ok: false, code: "EPERM", text: `当前会话没有 ${tool.capability ?? "该工具"} 权限` }
  }

  const args = request.args !== null && typeof request.args === "object"
    ? request.args as Record<string, unknown>
    : {}

  if (tool.approval && !await approve(request.tool, meta.owner, args)) {
    audit({
      session: request.session,
      tool: request.tool,
      owner,
      outcome: "denied",
      code: "EPERM",
      detail: `用户拒绝 ${clip(JSON.stringify(args))}`,
    })
    return { ok: false, code: "EPERM", text: "用户拒绝该操作" }
  }

  log.info("agent tool call", {
    session: request.session,
    tool: request.tool,
    args,
    owner: meta.owner?.pluginId ?? "host",
  })

  try {
    const text = await tool.run(meta.owner, args, request.session)
    audit({
      session: request.session,
      tool: request.tool,
      owner,
      outcome: "ok",
      detail: `${clip(JSON.stringify(args))} -> ${clip(text)}`,
    })
    return { ok: true, text }
  }
  catch (error) {
    const message = error instanceof Error
      ? error.message
      : String(error)
    audit({
      session: request.session,
      tool: request.tool,
      owner,
      outcome: "failed",
      code: "EUNAVAILABLE",
      detail: message,
    })
    return { ok: false, code: "EUNAVAILABLE", text: message }
  }
}

/** 订阅宿主工具通道, 处理扩展转发的调用 */
export async function installAgentToolBridge(): Promise<() => void> {
  return bridge.agent.onToolRequest((request) => {
    void execute(request).then(reply => bridge.agent.bridgeReply(request.requestId, reply))
  })
}
