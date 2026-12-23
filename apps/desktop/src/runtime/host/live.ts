import type { Context, PluginDefinition } from "@iotabox/types"

export interface LivePluginInstance {
  ctx: Context
  definition: PluginDefinition
  widgetId: string | null
}

const live = new Map<string, LivePluginInstance>()

export function setLiveInstance(instanceId: string, value: LivePluginInstance): void {
  live.set(instanceId, value)
}

export function liveInstance(instanceId: string): LivePluginInstance | undefined {
  return live.get(instanceId)
}

export function removeLiveInstance(instanceId: string): void {
  live.delete(instanceId)
}
