import type { PluginInfo } from "@iotabox/types"
import type { NewTabConfig, NewTabGroupView } from "./types"

/** 解析分组视图: 过滤未启用插件, 未分配的落到默认组 */
export function resolveView(config: NewTabConfig, catalog: PluginInfo[]): NewTabGroupView[] {
  const enabled = catalog.filter(item => item.enabled && item.ui === true)
  const byId = new Map(enabled.map(item => [item.id, item]))
  const assigned = new Set<string>()
  const views: NewTabGroupView[] = []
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

/** 按最近记录顺序解析可展示的插件 */
export function resolveRecent(config: NewTabConfig, catalog: PluginInfo[]): PluginInfo[] {
  const byId = new Map(catalog.filter(item => item.enabled && item.ui === true).map(item => [item.id, item]))
  const plugins: PluginInfo[] = []

  for (const id of config.recent) {
    const plugin = byId.get(id)
    if (plugin !== undefined)
      plugins.push(plugin)
  }

  return plugins
}
