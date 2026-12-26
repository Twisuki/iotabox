import type { NewTabGroup } from "./types"
import { DEFAULT_GROUP_NAME, NEW_GROUP_NAME } from "./types"

/** 生成新的分组 id */
export function newGroupId(): string {
  return `group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

/** 过滤出合法的插件 id 列表 */
export function pluginIds(value: unknown): string[] {
  if (!Array.isArray(value))
    return []

  return value.filter((item): item is string => typeof item === "string" && item !== "")
}

/** 创建带默认名的分组 */
export function createDefaultGroup(): NewTabGroup {
  return {
    id: newGroupId(),
    name: DEFAULT_GROUP_NAME,
    plugins: [],
    default: true,
  }
}

/** 取下一个可用的新分组名 */
export function nextGroupName(groups: readonly NewTabGroup[]): string {
  const names = new Set(groups.map(group => group.name))
  if (!names.has(NEW_GROUP_NAME))
    return NEW_GROUP_NAME

  let index = 2
  while (names.has(`${NEW_GROUP_NAME} ${index}`))
    index += 1

  return `${NEW_GROUP_NAME} ${index}`
}
