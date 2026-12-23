import type { WidgetEntry, WidgetPlacement } from "@iotabox/types"
import type { WidgetDescriptor } from "@/runtime/sandbox/descriptor"
import { descriptorOf } from "@/runtime/host"
import { BUILTIN_PLUGIN_ID, BUILTIN_PLUGIN_NAME, builtinWidgets } from "@/widgets"

export type CatalogWidget = WidgetDescriptor & {
  /** 仅内置小组件保留宿主视图, 插件小组件在沙箱 iframe 内渲染 */
  view?: WidgetEntry["view"]
}

export interface CatalogEntry {
  pluginId: string
  pluginName: string
  icon: string | null
  entry: CatalogWidget
}

export function keyOf(pluginId: string, widgetId: string): string {
  return `${pluginId}/${widgetId}`
}

async function widgetsOf(pluginId: string): Promise<WidgetDescriptor[]> {
  try {
    const descriptor = await descriptorOf(pluginId)
    return descriptor.widgets
  }
  catch {
    return []
  }
}

function builtinWidgetsOf(): CatalogWidget[] {
  return builtinWidgets.map(entry => ({
    id: entry.id,
    name: entry.name,
    icon: entry.icon,
    chrome: entry.chrome,
    min: entry.min,
    max: entry.max,
    interval: entry.interval,
    modes: entry.modes,
    view: entry.view,
  }))
}

function builtinEntries(): CatalogEntry[] {
  return builtinWidgetsOf().map(entry => ({
    pluginId: BUILTIN_PLUGIN_ID,
    pluginName: BUILTIN_PLUGIN_NAME,
    icon: null,
    entry,
  }))
}

/** 枚举内置与已启用插件提供的小组件, 供画廊使用 */
export async function collectWidgets(plugins: readonly { id: string, name: string, icon?: string, enabled: boolean }[]): Promise<CatalogEntry[]> {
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

  return [
    ...builtinEntries(),
    ...groups.flat(),
  ]
}

/** 只解析已有摆放所属插件的小组件描述, 供网格渲染使用 */
export async function resolveEntries(placements: readonly WidgetPlacement[]): Promise<Map<string, CatalogWidget>> {
  const pluginIds = [
    ...new Set(placements.map(item => item.pluginId)),
  ].filter(pluginId => pluginId !== BUILTIN_PLUGIN_ID)
  const entries = new Map<string, CatalogWidget>()

  for (const entry of builtinWidgetsOf())
    entries.set(keyOf(BUILTIN_PLUGIN_ID, entry.id), entry)

  await Promise.all(pluginIds.map(async (pluginId) => {
    for (const entry of await widgetsOf(pluginId))
      entries.set(keyOf(pluginId, entry.id), entry)
  }))

  return entries
}
