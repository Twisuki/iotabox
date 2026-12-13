import type { StoreApi } from "@iotabox/types"
import type { Guard } from "./types"

export function createStoreApi(guard: Guard, instanceId: string, pluginId: string): StoreApi {
  return {
    instance: guard.namespace(instanceId, "store:instance", "store:instance", "store.instance"),
    plugin: guard.namespace(pluginId, "store:plugin", "store:plugin", "store.plugin"),
    global: guard.namespace("global", "store:global:read", "store:global:write", "store.global"),
  }
}
