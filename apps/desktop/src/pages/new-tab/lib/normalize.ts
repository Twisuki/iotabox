import type { NewTabConfig, NewTabGroup } from "./types"
import { createDefaultGroup, newGroupId, pluginIds } from "./base"
import { CONFIG_VERSION, RECENT_LIMIT } from "./types"

/** 归一化任意已存数据, 补齐默认分组与最近记录 */
export function normalizeConfig(value: unknown): NewTabConfig {
  if (typeof value !== "object" || value === null) {
    return {
      version: CONFIG_VERSION,
      groups: [
        createDefaultGroup(),
      ],
      recent: [],
    }
  }

  const raw = value as Record<string, unknown>
  const groups: NewTabGroup[] = []
  const groupIds = new Set<string>()
  const assigned = new Set<string>()
  let hasDefault = false

  if (Array.isArray(raw.groups)) {
    for (const item of raw.groups) {
      if (typeof item !== "object" || item === null)
        continue

      const group = item as Record<string, unknown>
      const name = typeof group.name === "string"
        ? group.name.trim()
        : ""
      if (name === "")
        continue

      let id = typeof group.id === "string"
        ? group.id.trim()
        : ""
      if (id === "" || groupIds.has(id))
        id = newGroupId()
      groupIds.add(id)

      const plugins = pluginIds(group.plugins).filter((pluginId) => {
        if (assigned.has(pluginId))
          return false
        assigned.add(pluginId)
        return true
      })

      const isDefault = group.default === true && !hasDefault
      if (isDefault)
        hasDefault = true

      groups.push({
        id,
        name,
        plugins,
        default: isDefault,
      })
    }
  }

  if (groups.length === 0) {
    groups.push(createDefaultGroup())
  }
  else if (!hasDefault) {
    const first = groups[0]
    if (first !== undefined)
      first.default = true
  }

  const recent = pluginIds(raw.recent).slice(0, RECENT_LIMIT)

  return { version: CONFIG_VERSION, groups, recent }
}
