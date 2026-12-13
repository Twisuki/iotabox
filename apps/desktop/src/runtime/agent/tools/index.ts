import type { AgentToolReply, AgentToolRequest } from "@iotabox/bridge"
import type { AgentTool, AgentToolOwner } from "./types"
import { createBridge } from "@iotabox/bridge"
import { log } from "@/logger"
import { sessionMeta } from "../manager"
import { audit, clip } from "./audit"
import { requireDeps } from "./deps"
import { TOOLS } from "./registry"

const bridge = createBridge()

export { configureAgentTools } from "./deps"
export type { AgentTabInfo, AgentTaskOptions, AgentTaskPatch, AgentToolDeps, AgentToolOwner } from "./types"

function allowed(owner: AgentToolOwner | null, tool: AgentTool): boolean {
  if (tool.capability === null)
    return true
  if (owner === null)
    return true
  return requireDeps().capabilitiesOf(owner.pluginId).includes(tool.capability) === true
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
    return { ok: false, code: "ENOENT", text: `Unknown tool: ${request.tool}` }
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
    return { ok: false, code: "EPERM", text: "Invalid session or token" }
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
    return { ok: false, code: "EPERM", text: `This session lacks the ${tool.capability ?? "required"} capability` }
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
    return { ok: false, code: "EPERM", text: "The user denied this operation" }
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
