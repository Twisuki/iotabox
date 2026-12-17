import type { NetApi } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"

export function createNetApi(options: ContextOptions, guard: Guard): NetApi {
  const { instanceId, bindings } = options

  return {
    http: {
      fetch: (url, init) => guard.require("net:http", "net.http.fetch")
        .then(() => bindings.net.httpFetch(instanceId, url, init)),
    },
    ws: {
      connect: (url, opts) => guard.require("net:ws", "net.ws.connect")
        .then(() => bindings.net.wsConnect(instanceId, url, opts)),
    },
  }
}
