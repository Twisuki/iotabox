import type { InstancesApi } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"

export function createInstancesApi(options: ContextOptions, guard: Guard): InstancesApi {
  const { host } = options

  return {
    start: (target, payload) => guard.require("instances:start", "instances.start")
      .then(() => host.start(target, payload)),
    stop: target => guard.require("instances:stop", "instances.stop").then(() => host.stop(target)),
    stopForce: target => guard.require("instances:stop", "instances.stop").then(() => host.stop(target, true)),
    reactivate: (target, payload) => guard.require("instances:reactivate", "instances.reactivate")
      .then(() => host.reactivate(target, payload)),
  }
}
