import type { AgentExit, AgentLine, AgentToolRequest, BridgeAgent } from "./types"
import { call, subscribe } from "./client"

const AGENT_LINE = "iotabox://agent/line"
const AGENT_STDERR = "iotabox://agent/stderr"
const AGENT_EXIT = "iotabox://agent/exit"
const AGENT_TOOL = "iotabox://agent/tool"

export function createAgent(): BridgeAgent {
  return {
    spawn: opts => call("agent_spawn", { opts }),
    alive: id => call("agent_alive", { id }),
    send: (id, line) => call("agent_send", { id, line }),
    kill: id => call("agent_kill", { id }),
    onLine: cb => subscribe<AgentLine>(AGENT_LINE, cb),
    onStderr: cb => subscribe<AgentLine>(AGENT_STDERR, cb),
    onExit: cb => subscribe<AgentExit>(AGENT_EXIT, cb),
    bridgePort: () => call("bridge_port"),
    bridgeReply: (id, payload) => call("bridge_reply", { id, payload }),
    onToolRequest: cb => subscribe<AgentToolRequest>(AGENT_TOOL, cb),
    buildPlugin: (dir, entry) => call("plugin_build", { dir, entry }),
  }
}
