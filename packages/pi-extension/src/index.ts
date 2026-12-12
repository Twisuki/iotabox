import process from "node:process"

const BRIDGE = process.env.IOTABOX_BRIDGE_URL ?? ""
const SESSION = process.env.IOTABOX_AGENT_SESSION ?? ""
const TOKEN = process.env.IOTABOX_AGENT_TOKEN ?? ""
const TIMEOUT_MS = 30000

interface BridgeReply {
  ok?: boolean
  code?: string
  text?: string
}

interface PiTool {
  name: string
  label: string
  description: string
  parameters: Record<string, unknown>
  execute: () => Promise<{ content: Array<{ type: string, text: string }>, details: Record<string, unknown>, isError?: boolean }>
}

interface PiApi {
  registerTool: (tool: PiTool) => void
}

async function forward(tool: string, args: Record<string, unknown>): Promise<BridgeReply> {
  if (BRIDGE === "")
    return { ok: false, code: "EUNAVAILABLE", text: "宿主工具通道未配置" }

  const response = await fetch(BRIDGE, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      session: SESSION,
      token: TOKEN,
      tool,
      args,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })

  return await response.json() as BridgeReply
}

function tool(name: string, label: string, description: string, bridgeTool: string): PiTool {
  return {
    name,
    label,
    description,
    parameters: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    async execute() {
      const reply = await forward(bridgeTool, {})
      const text = reply.text ?? "宿主没有返回内容"
      return {
        content: [
          { type: "text", text },
        ],
        details: { code: reply.code ?? null },
        isError: reply.ok !== true,
      }
    },
  }
}

export default function (pi: PiApi): void {
  pi.registerTool(tool(
    "iotabox_plugins",
    "iotabox plugins",
    "列出 iotabox 的插件及其来源与启用状态",
    "plugins.list",
  ))

  pi.registerTool(tool(
    "iotabox_instances",
    "iotabox instances",
    "列出当前运行中的 iotabox 实例",
    "instances.list",
  ))
}
