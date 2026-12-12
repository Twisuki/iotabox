import type { AgentToolRequest } from "@iotabox/bridge"
import type { DeclaredCapability } from "@iotabox/types"
import { createBridge } from "@iotabox/bridge"
import { log } from "@/logger"
import { sessionMeta } from "./manager"

const bridge = createBridge()

const CAPABILITY: Record<string, DeclaredCapability | null> = {
  "plugins.list": "registry:self",
  "instances.list": "registry:self",
}

export interface AgentToolOwner {
  instanceId: string
  pluginId: string
}

export interface AgentToolDeps {
  listInstances: (owner: AgentToolOwner | null) => Promise<Array<{ instanceId: string, pluginId: string, state: string }>>
  listPlugins: (owner: AgentToolOwner | null) => Promise<Array<{ id: string, name: string, version: string, source: string, enabled: boolean }>>
  capabilitiesOf: (pluginId: string) => DeclaredCapability[]
}

let deps: AgentToolDeps | null = null

/** 由宿主注入工具执行所需的宿主能力 */
export function configureAgentTools(next: AgentToolDeps): void {
  deps = next
}

function allowed(owner: AgentToolOwner | null, tool: string): boolean {
  const required = CAPABILITY[tool]
  if (required === null || required === undefined)
    return false
  if (owner === null)
    return true
  return deps?.capabilitiesOf(owner.pluginId).includes(required) === true
}

async function execute(owner: AgentToolOwner | null, tool: string): Promise<string> {
  if (deps === null)
    throw new Error("工具通道未就绪")

  if (tool === "instances.list") {
    const instances = await deps.listInstances(owner)
    if (instances.length === 0)
      return "没有运行中的实例"
    return instances
      .map(item => `${item.pluginId} ${item.instanceId} ${item.state}`)
      .join("\n")
  }

  if (tool === "plugins.list") {
    const plugins = await deps.listPlugins(owner)
    return plugins
      .map(item => `${item.id} ${item.name} ${item.version} ${item.source}${item.enabled ? "" : " (disabled)"}`)
      .join("\n")
  }

  throw new Error(`未知工具: ${tool}`)
}

async function handle(request: AgentToolRequest): Promise<void> {
  const args = request.args !== null && typeof request.args === "object"
    ? request.args as Record<string, unknown>
    : {}

  const meta = sessionMeta(request.session)
  const reply = async (payload: { ok: boolean, code?: string, text: string }): Promise<void> => {
    await bridge.agent.bridgeReply(request.requestId, payload).catch(() => undefined)
  }

  if (meta === null || meta.token !== request.token) {
    await reply({ ok: false, code: "EPERM", text: "会话或令牌无效" })
    return
  }

  if (!allowed(meta.owner, request.tool)) {
    await reply({ ok: false, code: "EPERM", text: `当前会话没有 ${CAPABILITY[request.tool] ?? "该工具"} 权限` })
    return
  }

  log.info("agent tool call", {
    session: request.session,
    tool: request.tool,
    args,
    owner: meta.owner?.pluginId ?? "host",
  })

  try {
    await reply({ ok: true, text: await execute(meta.owner, request.tool) })
  }
  catch (error) {
    await reply({
      ok: false,
      code: "EUNAVAILABLE",
      text: error instanceof Error
        ? error.message
        : String(error),
    })
  }
}

/** 订阅宿主工具通道, 处理扩展转发的调用 */
export async function installAgentToolBridge(): Promise<() => void> {
  return bridge.agent.onToolRequest((request) => {
    void handle(request)
  })
}
