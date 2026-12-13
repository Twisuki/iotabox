import type { HomeConfig } from "./types"
import { createDefaultGroup, newGroupId, nextGroupName } from "./base"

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
