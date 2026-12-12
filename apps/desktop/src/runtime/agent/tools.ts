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

export interface AgentToolDeps {
  listInstances: (owner: AgentToolOwner | null) => Promise<Array<{ instanceId: string, pluginId: string, state: string }>>
  listPlugins: (owner: AgentToolOwner | null) => Promise<Array<{ id: string, name: string, version: string, source: string, enabled: boolean }>>
  capabilitiesOf: (pluginId: string) => DeclaredCapability[]
  startInstance: (pluginId: string, payload: unknown) => Promise<string>
  stopInstance: (instanceId: string) => Promise<void>
  notify: (level: "info" | "success" | "warn" | "error", title: string, body?: string) => void
  setPluginEnabled: (pluginId: string, enabled: boolean) => Promise<void>
  rescanPlugins: () => Promise<void>
  storeGet: (pluginId: string, key: string) => unknown
  storeSet: (pluginId: string, key: string, value: unknown) => void
  confirm: (title: string, body: string) => Promise<boolean>
}

interface AgentTool {
  capability: DeclaredCapability | null
  approval: boolean
  run: (owner: AgentToolOwner | null, args: Record<string, unknown>) => Promise<string>
}

let deps: AgentToolDeps | null = null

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
      return `已启动 ${pluginId}, 实例 ${instanceId}`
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
  if (tool === undefined)
    return { ok: false, code: "ENOENT", text: `未知工具: ${request.tool}` }

  const meta = sessionMeta(request.session)
  if (meta === null || meta.token !== request.token)
    return { ok: false, code: "EPERM", text: "会话或令牌无效" }

  if (!allowed(meta.owner, tool))
    return { ok: false, code: "EPERM", text: `当前会话没有 ${tool.capability ?? "该工具"} 权限` }

  const args = request.args !== null && typeof request.args === "object"
    ? request.args as Record<string, unknown>
    : {}

  if (tool.approval && !await approve(request.tool, meta.owner, args))
    return { ok: false, code: "EPERM", text: "用户拒绝该操作" }

  log.info("agent tool call", {
    session: request.session,
    tool: request.tool,
    args,
    owner: meta.owner?.pluginId ?? "host",
  })

  try {
    return { ok: true, text: await tool.run(meta.owner, args) }
  }
  catch (error) {
    return {
      ok: false,
      code: "EUNAVAILABLE",
      text: error instanceof Error
        ? error.message
        : String(error),
    }
  }
}

/** 订阅宿主工具通道, 处理扩展转发的调用 */
export async function installAgentToolBridge(): Promise<() => void> {
  return bridge.agent.onToolRequest((request) => {
    void execute(request).then(reply => bridge.agent.bridgeReply(request.requestId, reply))
  })
}
