import type { WidgetChrome, WidgetModeGroup, WidgetSpan } from "@iotabox/types"

export interface WidgetActionDescriptor {
  id: string
  title: string
  icon?: string
}

export interface WidgetDescriptor {
  id: string
  name: string
  icon?: string
  chrome?: WidgetChrome
  min?: WidgetSpan
  max?: WidgetSpan
  interval?: number
  modes?: WidgetModeGroup[]
  actions?: WidgetActionDescriptor[]
}

export interface PluginDescriptor {
  hasUi: boolean
  widgets: WidgetDescriptor[]
}

const WIDGET_ID_PATTERN = /^[a-z][a-z0-9-]*$/u
const DEFAULT_MIN: WidgetSpan = { w: 2, h: 2 }
const DEFAULT_MAX: WidgetSpan = { w: 12, h: 12 }
const INTERVAL_FLOOR = 30_000
const INTERVAL_FAST_FLOOR = 1_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function clampDimension(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isInteger(value))
    return fallback
  return Math.min(12, Math.max(1, value))
}

function spanOf(value: unknown, fallback: WidgetSpan): WidgetSpan {
  if (!isRecord(value))
    return { ...fallback }
  return {
    w: clampDimension(value.w, fallback.w),
    h: clampDimension(value.h, fallback.h),
  }
}

function modesOf(value: unknown): WidgetModeGroup[] | undefined {
  if (!Array.isArray(value))
    return undefined
  const groups: WidgetModeGroup[] = []
  const seen = new Set<string>()
  for (const raw of value) {
    if (!isRecord(raw) || typeof raw.id !== "string" || !WIDGET_ID_PATTERN.test(raw.id) || seen.has(raw.id))
      continue
    if (typeof raw.title !== "string" || raw.title === "" || !Array.isArray(raw.options))
      continue
    const options: WidgetModeGroup["options"] = []
    const optionSeen = new Set<string>()
    for (const option of raw.options) {
      if (!isRecord(option) || typeof option.id !== "string" || !WIDGET_ID_PATTERN.test(option.id) || optionSeen.has(option.id))
        continue
      if (typeof option.title !== "string" || option.title === "")
        continue
      optionSeen.add(option.id)
      options.push({ id: option.id, title: option.title })
    }
    if (options.length === 0)
      continue
    seen.add(raw.id)
    groups.push({
      id: raw.id,
      title: raw.title,
      options,
    })
  }
  return groups.length === 0
    ? undefined
    : groups
}

function actionsOf(entry: Record<string, unknown>, widgetId: string): WidgetActionDescriptor[] | undefined {
  if (!Array.isArray(entry.actions))
    return undefined
  const actions: WidgetActionDescriptor[] = []
  const seen = new Set<string>()
  for (const raw of entry.actions) {
    if (!isRecord(raw) || typeof raw.id !== "string" || !WIDGET_ID_PATTERN.test(raw.id)) {
      throw new Error(`小组件 ${widgetId} 的 action id 非法: ${String(isRecord(raw)
        ? raw.id
        : raw)}`)
    }
    if (seen.has(raw.id))
      throw new Error(`小组件 ${widgetId} 的 action id 重复: ${raw.id}`)
    if (typeof raw.title !== "string" || raw.title === "" || typeof raw.run !== "function")
      throw new Error(`小组件 ${widgetId} 的 action ${raw.id} 缺少 title 或 run`)
    if (raw.enabled !== undefined && typeof raw.enabled !== "function")
      throw new Error(`小组件 ${widgetId} 的 action ${raw.id} 的 enabled 需要是函数`)
    if (raw.icon !== undefined && typeof raw.icon !== "string")
      throw new Error(`小组件 ${widgetId} 的 action ${raw.id} 的 icon 需要是字符串`)
    seen.add(raw.id)
    actions.push({
      id: raw.id,
      title: raw.title,
      icon: typeof raw.icon === "string"
        ? raw.icon
        : undefined,
    })
  }
  return actions
}

/** 从插件定义提取可跨沙箱传输的描述符; 函数字段留在沙箱内 */
export function describeDefinition(input: unknown, capabilities: readonly string[] = []): PluginDescriptor {
  if (!isRecord(input))
    throw new Error("模块需要默认导出插件定义对象")
  if (input.ui !== undefined && input.ui !== null && typeof input.ui !== "function")
    throw new Error("定义的 ui 需要是组件或 null")

  const intervalFloor = capabilities.includes("ui:fast-refresh")
    ? INTERVAL_FAST_FLOOR
    : INTERVAL_FLOOR
  const widgets: WidgetDescriptor[] = []
  const seen = new Set<string>()
  const rawWidgets = Array.isArray(input.widget)
    ? input.widget
    : []

  for (const raw of rawWidgets) {
    if (!isRecord(raw) || typeof raw.id !== "string" || !WIDGET_ID_PATTERN.test(raw.id)) {
      throw new Error(`小组件 id 非法: ${String(isRecord(raw)
        ? raw.id
        : raw)}`)
    }
    if (seen.has(raw.id))
      throw new Error(`小组件 id 重复: ${raw.id}`)
    if (typeof raw.view !== "function")
      throw new TypeError(`小组件 ${raw.id} 缺少 view`)
    const min = spanOf(raw.min, DEFAULT_MIN)
    const max = spanOf(raw.max, DEFAULT_MAX)
    const fixedMax = {
      w: Math.max(min.w, max.w),
      h: Math.max(min.h, max.h),
    }
    const actions = actionsOf(raw, raw.id)
    const modes = modesOf(raw.modes)
    const chrome: WidgetChrome = raw.chrome === "immersive"
      ? "immersive"
      : "card"
    seen.add(raw.id)
    widgets.push({
      id: raw.id,
      name: typeof raw.name === "string" && raw.name !== ""
        ? raw.name
        : raw.id,
      icon: typeof raw.icon === "string"
        ? raw.icon
        : undefined,
      chrome,
      min,
      max: fixedMax,
      interval: typeof raw.interval === "number"
        ? Math.max(raw.interval, intervalFloor)
        : undefined,
      modes,
      actions,
    })
  }

  return {
    hasUi: typeof input.ui === "function",
    widgets,
  }
}
