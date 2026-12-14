import type { Host } from "@iotabox/core"
import type { Context, ViewComponent } from "@iotabox/types"
import { log } from "@/logger"

export function createAccess(host: Host) {
  function getInstance(instanceId: string): { ctx: Context, ui?: ViewComponent } | undefined {
    const ctx = host.getContext(instanceId)
    const definition = host.getDefinition(instanceId)
    if (ctx === undefined || definition === undefined)
      return undefined
    return {
      ctx,
      ui: definition.ui ?? undefined,
    }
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
