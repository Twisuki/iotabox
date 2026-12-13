import type { Host } from "@iotabox/core"
import type { Context, PluginModule } from "@iotabox/types"
import { log } from "@/logger"

export function createAccess(host: Host) {
  function getInstance(instanceId: string): { ctx: Context, component?: PluginModule["default"] } | undefined {
    const ctx = host.getContext(instanceId)
    const module = host.getModule(instanceId)
    if (ctx === undefined || module === undefined)
      return undefined
    return { ctx, component: module.default }
  }

  function reportInstanceError(instanceId: string, error: unknown): void {
    void host.markFailed(instanceId, error instanceof Error
      ? error.message
      : String(error))
      .catch((caught: unknown) => {
        log.warn("mark instance failed failed", instanceId, caught)
      })
  }

  return { getInstance, reportInstanceError }
}
