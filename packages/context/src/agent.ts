import type { AgentApi, AgentStartOptions } from "@iotabox/types"
import type { AgentOwner, ContextOptions, Guard } from "./types"

export function createAgentApi(options: ContextOptions, guard: Guard): { agent: AgentApi, owner: AgentOwner } {
  const { instanceId, pluginId, bindings } = options

  const owner: AgentOwner = {
    instanceId,
    pluginId,
    access: guard.can("agent:exec")
      ? "exec"
      : guard.can("agent:write")
        ? "write"
        : "read",
  }

  const requireCwd = (cwd: AgentStartOptions["cwd"]): Promise<void> =>
    guard.require(
      cwd?.base === "abs"
        ? "agent:abs"
        : "agent:run",
      `agent.cwd.${cwd?.base ?? "workspace"}`,
    )

  const agent: AgentApi = {
    start: opts => guard.require("agent:run", "agent.start")
      .then(() => requireCwd(opts?.cwd))
      .then(() => bindings.agent.start(owner, opts ?? {})),
    run: opts => guard.require("agent:run", "agent.run")
      .then(() => requireCwd(opts.cwd))
      .then(() => bindings.agent.run(owner, opts)),
    list: () => guard.require("agent:run", "agent.list")
      .then(() => bindings.agent.list(owner)),
  }

  return { agent, owner }
}
