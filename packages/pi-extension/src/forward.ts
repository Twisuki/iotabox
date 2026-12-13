import type { BridgeReply } from "./types"
import process from "node:process"

const BRIDGE = process.env.IOTABOX_BRIDGE_URL ?? ""
const SESSION = process.env.IOTABOX_AGENT_SESSION ?? ""
const TOKEN = process.env.IOTABOX_AGENT_TOKEN ?? ""
const TIMEOUT_MS = 30000

export async function forward(bridgeTool: string, args: Record<string, unknown>): Promise<BridgeReply> {
  if (BRIDGE === "")
    return { ok: false, code: "EUNAVAILABLE", text: "宿主工具通道未配置" }

  const response = await fetch(BRIDGE, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      session: SESSION,
      token: TOKEN,
      tool: bridgeTool,
      args,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })

  return await response.json() as BridgeReply
}
