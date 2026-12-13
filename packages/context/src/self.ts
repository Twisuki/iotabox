import type { SelfApi } from "@iotabox/types"
import type { ContextOptions } from "./types"
import { ContextError } from "@iotabox/types"

export function createSelfApi(options: ContextOptions): SelfApi {
  const { instanceId, pluginId, args, signal, host, bindings } = options

  return {
    id: instanceId,
    pluginId,
    args,
    signal,
    stop: () => host.stop(instanceId).catch((error: unknown) => {
      if (error instanceof ContextError && error.code === "ENOENT")
        return
      throw error
    }),
    abort: (reason) => {
      bindings.abort(reason)
      return Promise.resolve()
    },
  }
}
