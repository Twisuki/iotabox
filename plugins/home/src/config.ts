import type { PluginInfo } from "@iotabox/types"

export interface HomeGroup {
  id: string
  name: string
  plugins: string[]
  default: boolean
}

export interface HomeConfig {
  version: 1
  groups: HomeGroup[]
  recent: string[]
}

export interface HomeGroupView {
  id: string
  name: string
  plugins: PluginInfo[]
  default: boolean
}

export const CONFIG_STORE_KEY = "config"
export const CONFIG_VERSION = 1
export const RECENT_LIMIT = 8
export const DEFAULT_GROUP_NAME = "默认"
export const NEW_GROUP_NAME = "新分组"

function newGroupId(): string {
  return `group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function pluginIds(value: unknown): string[] {
  if (!Array.isArray(value))
    return []

  return value.filter((item): item is string => typeof item === "string" && item !== "")
}

function createDefaultGroup(): HomeGroup {
  return {
    id: newGroupId(),
    name: DEFAULT_GROUP_NAME,
    plugins: [],
    default: true,
  }
}

function nextGroupName(groups: readonly HomeGroup[]): string {
  const names = new Set(groups.map(group => group.name))
  if (!names.has(NEW_GROUP_NAME))
    return NEW_GROUP_NAME

  let index = 2
  while (names.has(`${NEW_GROUP_NAME} ${index}`))
    index += 1

  return `${NEW_GROUP_NAME} ${index}`
}

export function normalizeConfig(value: unknown): HomeConfig {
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
  const groups: HomeGroup[] = []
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

export function createGroup(config: HomeConfig, name?: string): HomeConfig {
  const trimmed = name?.trim() ?? ""
  const groupName = trimmed === ""
    ? nextGroupName(config.groups)
    : trimmed

  return {
    ...config,
    groups: [
      ...config.groups,
      {
        id: newGroupId(),
        name: groupName,
        plugins: [],
        default: false,
      },
    ],
  }
}

export function renameGroup(config: HomeConfig, id: string, name: string): HomeConfig {
  const next = name.trim()
  if (next === "")
    return config

  return {
    ...config,
    groups: config.groups.map(group => (group.id === id
      ? { ...group, name: next }
      : group)),
  }
}

export function deleteGroup(config: HomeConfig, id: string): HomeConfig {
  const removed = config.groups.find(group => group.id === id)
  const groups = config.groups.filter(group => group.id !== id)

  if (removed?.default === true) {
    const first = groups[0]
    if (first === undefined) {
      groups.push(createDefaultGroup())
    }
    else {
      groups[0] = { ...first, default: true }
    }
  }

  return { ...config, groups }
}

export function setDefaultGroup(config: HomeConfig, id: string): HomeConfig {
  if (!config.groups.some(group => group.id === id))
    return config

  return {
    ...config,
    groups: config.groups.map(group => ({ ...group, default: group.id === id })),
  }
}

export function moveGroup(config: HomeConfig, id: string, delta: number): HomeConfig {
  const index = config.groups.findIndex(group => group.id === id)
  const target = index + delta
  if (index < 0 || target < 0 || target >= config.groups.length)
    return config

  const groups = [...config.groups]
  const [group] = groups.splice(index, 1)
  if (group === undefined)
    return config

  groups.splice(target, 0, group)
  return { ...config, groups }
}

export function assignPlugin(config: HomeConfig, pluginId: string, groupId: string): HomeConfig {
  const groups = config.groups.map(group => ({
    ...group,
    plugins: group.plugins.filter(item => item !== pluginId),
  }))

  const target = groups.find(group => group.id === groupId)
  if (target !== undefined)
    target.plugins.push(pluginId)

  return { ...config, groups }
}

export function groupOf(config: HomeConfig, pluginId: string): string | null {
  for (const group of config.groups) {
    if (group.plugins.includes(pluginId))
      return group.id
  }

  return null
}

export function resolveView(config: HomeConfig, catalog: PluginInfo[]): HomeGroupView[] {
  const enabled = catalog.filter(item => item.enabled)
  const byId = new Map(enabled.map(item => [item.id, item]))
  const assigned = new Set<string>()
  const views: HomeGroupView[] = []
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
