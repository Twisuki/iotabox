import type { PluginInfo, WidgetEntry, WidgetPlacement } from "@iotabox/types"
import { definitionOf } from "@/runtime/host"

export interface CatalogEntry {
  pluginId: string
  pluginName: string
  icon: string | null
  entry: WidgetEntry
}

export function keyOf(pluginId: string, widgetId: string): string {
  return `${pluginId}/${widgetId}`
}

async function widgetsOf(pluginId: string): Promise<WidgetEntry[]> {
  try {
    const definition = await definitionOf(pluginId)
    return definition.widget ?? []
  }
  catch {
    return []
  }
}

/** 枚举已启用插件提供的小组件, 供画廊使用 */
export async function collectWidgets(plugins: readonly PluginInfo[]): Promise<CatalogEntry[]> {
  const groups = await Promise.all(plugins
    .filter(plugin => plugin.enabled)
    .map(async (plugin) => {
      const widgets = await widgetsOf(plugin.id)
      return widgets.map(entry => ({
        pluginId: plugin.id,
        pluginName: plugin.name,
        icon: plugin.icon ?? null,
        entry,
      }))
    }))

  return groups.flat()
}

/** 只解析已有摆放所属插件的定义, 供网格渲染使用 */
export async function resolveEntries(placements: readonly WidgetPlacement[]): Promise<Map<string, WidgetEntry>> {
  const pluginIds = [
    ...new Set(placements.map(item => item.pluginId)),
  ]
  const entries = new Map<string, WidgetEntry>()

  await Promise.all(pluginIds.map(async (pluginId) => {
    for (const entry of await widgetsOf(pluginId))
      entries.set(keyOf(pluginId, entry.id), entry)
  }))

  return entries
}
