import type { EndpointApi } from "@iotabox/types"
import type { Guard } from "./types"
import { notReady } from "./guard"

export function createEndpointsApi(_guard: Guard): EndpointApi {
  return {
    expose: () => () => undefined,
    invoke: () => notReady("endpoints.invoke"),
    list: () => notReady("endpoints.list"),
  }
}
