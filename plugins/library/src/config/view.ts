import type { PluginInfo } from "@iotabox/types"
import type { LibraryConfig, LibraryGroupView } from "./types"

export function groupOf(config: LibraryConfig, pluginId: string): string | null {
  for (const group of config.groups) {
    if (group.plugins.includes(pluginId))
      return group.id
  }

  return null
}

export function resolveView(config: LibraryConfig, catalog: PluginInfo[]): LibraryGroupView[] {
  const enabled = catalog.filter(item => item.enabled)
  const byId = new Map(enabled.map(item => [item.id, item]))
  const assigned = new Set<string>()
  const views: LibraryGroupView[] = []
  let defaultIndex = -1

  for (const group of config.groups) {
    if (group.default)
      defaultIndex = views.length

    const plugins: PluginInfo[] = []

    for (const id of group.plugins) {
      const plugin = byId.get(id)
      if (plugin === undefined || assigned.has(id))
        continue

      assigned.add(id)
      plugins.push(plugin)
    }

    views.push({
      id: group.id,
      name: group.name,
      plugins,
      default: group.default,
    })
  }

  const rest = enabled.filter(item => !assigned.has(item.id))
  const target = defaultIndex >= 0
    ? views[defaultIndex]
    : undefined

  if (target !== undefined) {
    for (const plugin of rest) {
      assigned.add(plugin.id)
      target.plugins.push(plugin)
    }
  }

  return views
}
