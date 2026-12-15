import type { WidgetModeGroup } from "@iotabox/types"

/** 从文件读出的模式选择, 只保留非空字符串值 */
export function normalizeModes(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return {}

  const modes: Record<string, string> = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (typeof item === "string" && item !== "")
      modes[key] = item
  }
  return modes
}

/** 按定义补齐每组的默认值, 未知选项回落到第一个 */
export function resolveModes(groups: readonly WidgetModeGroup[] | undefined, stored: Record<string, string>): Record<string, string> {
  const modes: Record<string, string> = {}
  for (const group of groups ?? []) {
    const current = stored[group.id]
    const valid = current !== undefined && group.options.some(option => option.id === current)
    modes[group.id] = valid
      ? current
      : (group.options[0]?.id ?? "")
  }
  return modes
}
