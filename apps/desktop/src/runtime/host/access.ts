import type { Host } from "@iotabox/core"
import { log } from "@/logger"

export function createAccess(host: Host) {
  function reportInstanceError(instanceId: string, error: unknown): void {
    void host.markFailed(instanceId, error instanceof Error
      ? error.message
      : String(error))
      .catch((caught: unknown) => {
        log.warn("mark instance failed failed", instanceId, caught)
      })
  }

  return { reportInstanceError }
}
