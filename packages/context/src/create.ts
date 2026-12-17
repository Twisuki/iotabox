import type { Context } from "@iotabox/types"
import type { ContextOptions } from "./types"
import { createAgentApi } from "./agent"
import { createEndpointsApi } from "./endpoints"
import { createFsApi } from "./fs"
import { createGuard } from "./guard"
import { createHostApi } from "./host"
import { createInstancesApi } from "./instances"
import { createLogApi } from "./log"
import { createNetApi } from "./net"
import { createNotifications } from "./notifications"
import { createProcessApi } from "./process"
import { createRegistryApi } from "./registry"
import { createSelfApi } from "./self"
import { createStoreApi } from "./store"
import { createTaskApi } from "./task"
import { createUiApi } from "./ui"

export function createContext(options: ContextOptions): Context {
  const guard = createGuard(options)
  const { agent } = createAgentApi(options, guard)

  return {
    self: createSelfApi(options),
    log: createLogApi(options),
    paths: options.paths,
    fs: createFsApi(options, guard),
    process: createProcessApi(options, guard),
    instances: createInstancesApi(options, guard),
    endpoints: createEndpointsApi(options, guard),
    registry: createRegistryApi(options, guard),
    net: createNetApi(options, guard),
    host: createHostApi(options, guard),
    ui: createUiApi(options, guard),
    task: createTaskApi(options, guard),
    ...createNotifications(options, guard),
    agent,
    store: createStoreApi(guard, options.instanceId, options.pluginId),
    can: guard.can,
  }
}
