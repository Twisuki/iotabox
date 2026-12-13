import type { RegistryApi } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"
import { pluginInfo } from "./lib"

export function createRegistryApi(options: ContextOptions, guard: Guard): RegistryApi {
  const { host, pluginId } = options

  return {
    selfPlugin: () => guard.require("registry:self", "registry.selfPlugin")
      .then(() => host.listInstances({ pluginId })),
    query: filter => guard.require("registry:all", "registry.query")
      .then(() => host.listInstances(filter)),
    plugins: () => guard.require("registry:all", "registry.plugins")
      .then(() => host.listPlugins().map(pluginInfo)),
  }
}
