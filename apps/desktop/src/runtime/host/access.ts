import type { Host } from "@iotabox/core"
import type { Context, InstanceInfo, PluginDefinition, ViewComponent, WidgetViewComponent } from "@iotabox/types"
import { log } from "@/logger"

function viewOf(definition: PluginDefinition, info: InstanceInfo): ViewComponent | WidgetViewComponent | undefined {
  if (info.surface === "widget")
    return definition.widget?.find(item => item.id === info.widgetId)?.view
  return definition.ui ?? undefined
}

export function createAccess(host: Host) {
  function getInstance(instanceId: string): { ctx: Context, view?: ViewComponent | WidgetViewComponent } | undefined {
    const ctx = host.getContext(instanceId)
    const definition = host.getDefinition(instanceId)
    const info = host.getInfo(instanceId)
    if (ctx === undefined || definition === undefined || info === undefined)
      return undefined
    return {
      ctx,
      view: viewOf(definition, info),
    }
  }

  function reportInstanceError(instanceId: string, error: unknown): void {
    void host.markFailed(instanceId, error instanceof Error
      ? error.message
      : String(error))
      .catch((caught: unknown) => {
        log.warn("mark instance failed failed", instanceId, caught)
      })
  }

  return { getInstance, reportInstanceError }
}
