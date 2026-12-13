import type { LogApi } from "@iotabox/types"
import type { ContextOptions } from "./types"

export function createLogApi(options: ContextOptions): LogApi {
  const { bridge, pluginId } = options

  return {
    debug: (msg, meta) => bridge.log.write("debug", pluginId, msg, meta),
    info: (msg, meta) => bridge.log.write("info", pluginId, msg, meta),
    warn: (msg, meta) => bridge.log.write("warn", pluginId, msg, meta),
    error: (msg, meta) => bridge.log.write("error", pluginId, msg, meta),
  }
}
