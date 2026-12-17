import type { ProcessApi } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"

export function createProcessApi(options: ContextOptions, guard: Guard): ProcessApi {
  const { bridge, instanceId } = options

  return {
    exec: (command, argv, opts) => guard.require("process:exec", "process.exec")
      .then(() => bridge.process.exec(command, argv, opts)),
    spawn: (command, argv, opts) => guard.require("process:spawn", "process.spawn")
      .then(() => bridge.process.spawn(command, argv, opts, instanceId)),
    which: command => guard.require("process:exec", "process.which")
      .then(() => bridge.process.which(command)),
    open: target => guard.require("process:open", "process.open")
      .then(() => bridge.process.open(target)),
  }
}
