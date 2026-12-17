import type { DeclaredCapability, EndpointApi } from "@iotabox/types"
import type { ContextOptions, EndpointOwner, Guard } from "./types"
import { ContextError } from "@iotabox/types"

function hasInvokeCapability(options: ContextOptions): boolean {
  return options.capabilities.some(item => item === "endpoints:invoke" || item.startsWith("endpoints:invoke:"))
}

export function createEndpointsApi(options: ContextOptions, guard: Guard): EndpointApi {
  const { instanceId, pluginId, source, bindings } = options
  const owner: EndpointOwner = {
    instanceId,
    pluginId,
    builtin: source === "builtin",
    canInvoke: target => guard.can(`endpoints:invoke:${target}` as DeclaredCapability),
  }

  return {
    expose: (name, handler) => {
      if (!guard.can("endpoints:expose"))
        throw new ContextError("EPERM", "endpoints.expose requires endpoints:expose")
      return bindings.endpoints.expose(owner, name, handler)
    },
    invoke: (target, name, payload, opts) => {
      if (!hasInvokeCapability(options))
        return Promise.reject(new ContextError("EPERM", "endpoints.invoke requires endpoints:invoke"))
      const gate = opts?.start
        ? guard.require("instances:start", "endpoints.invoke.start")
        : Promise.resolve()
      return gate.then(() => bindings.endpoints.invoke(owner, target, name, payload, opts))
    },
    list: () => guard.require("endpoints:invoke", "endpoints.list")
      .then(() => bindings.endpoints.list(owner)),
  }
}
