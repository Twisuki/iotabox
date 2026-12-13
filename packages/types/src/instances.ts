import type { StartResult } from "./instance"

export interface InstancesApi {
  start: (pluginId: string, args?: unknown) => Promise<StartResult>
  stop: (instanceId: string) => Promise<void>
  stopForce: (instanceId: string) => Promise<void>
  reactivate: (instanceId: string, args?: unknown) => Promise<void>
}
