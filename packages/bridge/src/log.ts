import type { BridgeLog } from "./types"
import { call } from "./client"

export function createLog(): BridgeLog {
  return {
    write: (level, scope, message, meta) => {
      void call("log_write", { level, scope, message, meta }).catch(() => undefined)
    },
  }
}
