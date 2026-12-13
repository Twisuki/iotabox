import type { AgentToolOwner } from "./types"
import { createBridge } from "@iotabox/bridge"

const bridge = createBridge()

const AUDIT_LIMIT = 300

export function clip(value: string): string {
  return value.length > AUDIT_LIMIT
    ? `${value.slice(0, AUDIT_LIMIT)}...`
    : value
}

export function audit(entry: {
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
