import type { NewTabConfig } from "./types"
import { createDefaultGroup, newGroupId, nextGroupName } from "./base"

/** 追加一个空分组 */
export function createGroup(config: NewTabConfig, name?: string): NewTabConfig {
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

/** 重命名分组, 空名忽略 */
export function renameGroup(config: NewTabConfig, id: string, name: string): NewTabConfig {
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

/** 删除分组, 默认组删除时顺延 */
export function deleteGroup(config: NewTabConfig, id: string): NewTabConfig {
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

/** 设置默认分组 */
export function setDefaultGroup(config: NewTabConfig, id: string): NewTabConfig {
  if (!config.groups.some(group => group.id === id))
    return config

  return {
    ...config,
    groups: config.groups.map(group => ({ ...group, default: group.id === id })),
  }
}

/** 按偏移移动分组顺序 */
export function moveGroup(config: NewTabConfig, id: string, delta: number): NewTabConfig {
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

/** 把插件分配到指定分组 */
export function assignPlugin(config: NewTabConfig, pluginId: string, groupId: string): NewTabConfig {
  const groups = config.groups.map(group => ({
    ...group,
    plugins: group.plugins.filter(item => item !== pluginId),
  }))

  const target = groups.find(group => group.id === groupId)
  if (target !== undefined)
    target.plugins.push(pluginId)

  return { ...config, groups }
}

/** 记录一次最近使用 */
export function pushRecent(config: NewTabConfig, pluginId: string, limit: number): NewTabConfig {
  return {
    ...config,
    recent: [
      pluginId,
      ...config.recent.filter(id => id !== pluginId),
    ].slice(0, limit),
  }
}
