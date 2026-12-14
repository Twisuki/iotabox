import type { LibraryGroup } from "./types"
import { DEFAULT_GROUP_NAME, NEW_GROUP_NAME } from "./types"

export function newGroupId(): string {
  return `group-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function pluginIds(value: unknown): string[] {
  if (!Array.isArray(value))
    return []

  return value.filter((item): item is string => typeof item === "string" && item !== "")
}

export function createDefaultGroup(): LibraryGroup {
  return {
    id: newGroupId(),
    name: DEFAULT_GROUP_NAME,
    plugins: [],
    default: true,
  }
}

export function nextGroupName(groups: readonly LibraryGroup[]): string {
  const names = new Set(groups.map(group => group.name))
  if (!names.has(NEW_GROUP_NAME))
    return NEW_GROUP_NAME

  let index = 2
  while (names.has(`${NEW_GROUP_NAME} ${index}`))
    index += 1

  return `${NEW_GROUP_NAME} ${index}`
}
