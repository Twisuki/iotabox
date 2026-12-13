import type { TaskApi } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"

export function createTaskApi(options: ContextOptions, guard: Guard): TaskApi {
  const { task } = options.bindings

  return {
    create: options => guard.require("task:control", "task.create")
      .then(() => task.create(options)),
  }
}
