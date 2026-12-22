import type { DeclaredCapability, PluginDefinition, PluginManifest, PluginSource, ViewComponent, WidgetAction, WidgetChrome, WidgetEntry, WidgetModeGroup, WidgetSpan } from "@iotabox/types"
import { BUILTIN_ONLY_CAPABILITIES, CAPABILITIES, ContextError, DEFAULT_WIDGET_MAX, DEFAULT_WIDGET_MIN, GRID_COLUMNS, WIDGET_INTERVAL_FAST_FLOOR, WIDGET_INTERVAL_FLOOR } from "@iotabox/types"
import { satisfies, validRange } from "semver"

const ENTRY_PATTERN = /^[\w.-]+\.js$/
const WIDGET_ID_PATTERN = /^[a-z][a-z0-9-]*$/u

export interface ManifestAudit {
  /** 阻断加载的问题 */
  errors: string[]
  /** 记录但不阻断的问题 */
  warnings: string[]
}

function isKnownCapability(capability: string): boolean {
  if ((CAPABILITIES as readonly string[]).includes(capability))
    return true
  return /^endpoints:invoke:[\w.-]+$/.test(capability)
}

function auditEntry(manifest: PluginManifest): string[] {
  const entry = manifest.entry ?? "index.js"
  if (!ENTRY_PATTERN.test(entry))
    return [`清单字段 "entry" 需为同级 js 文件名, 当前为 ${entry}`]
  return []
}

function auditCapabilities(capabilities: DeclaredCapability[], source: PluginSource): ManifestAudit {
  const errors: string[] = []
  const warnings: string[] = []
  const builtinOnly = BUILTIN_ONLY_CAPABILITIES as readonly string[]

  for (const capability of capabilities) {
    if (!isKnownCapability(capability)) {
      errors.push(`未知 capability: ${capability}`)
      continue
    }
    if (source !== "builtin" && builtinOnly.includes(capability))
      warnings.push(`capability ${capability} 仅内置插件可得, 已忽略`)
  }

  return { errors, warnings }
}

/** 校验清单的产物侧约束, 构建期与加载期共用 */
export function auditManifest(manifest: PluginManifest, source: PluginSource = "external"): ManifestAudit {
  const capabilities = auditCapabilities(manifest.capabilities ?? [], source)
  return {
    errors: [
      ...auditEntry(manifest),
      ...capabilities.errors,
    ],
    warnings: capabilities.warnings,
  }
}

/** 校验宿主 api 版本范围, 不兼容时抛 EINVAL */
export function checkHostApi(manifest: PluginManifest, hostVersion: string): void {
  if (validRange(manifest.hostApi) === null)
    throw new ContextError("EINVAL", `插件 ${manifest.id} 的 hostApi 不是合法范围: ${manifest.hostApi}`)
  if (!satisfies(hostVersion, manifest.hostApi))
    throw new ContextError("EINVAL", `插件 ${manifest.id} 需要 hostApi ${manifest.hostApi}, 当前宿主为 ${hostVersion}`)
}

export interface DefinitionAudit {
  /** 阻断加载的问题 */
  errors: string[]
  /** 记录但不阻断的问题 */
  warnings: string[]
  /** 归一化后的定义, 元数据已降级 */
  definition: PluginDefinition
}

/** 读取模块默认导出, 形状不对时抛 EINVAL */
function readDefinition(input: unknown): PluginDefinition {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    throw new ContextError("EINVAL", "模块需要默认导出插件定义对象")

  const raw = input as Record<string, unknown>
  if (raw.ui !== undefined && raw.ui !== null && typeof raw.ui !== "function")
    throw new ContextError("EINVAL", "定义的 ui 需要是组件或 null")
  if (raw.icon !== undefined && typeof raw.icon !== "function")
    throw new ContextError("EINVAL", "定义的 icon 需要是组件")

  return {
    icon: raw.icon as PluginDefinition["icon"],
    hooks: raw.hooks as PluginDefinition["hooks"],
    ui: typeof raw.ui === "function"
      ? raw.ui as ViewComponent
      : null,
    widget: Array.isArray(raw.widget)
      ? raw.widget as WidgetEntry[]
      : [],
  }
}

/** 小组件定时重挂载的下界, 声明 ui:fast-refresh 后进入快档 */
function intervalFloor(manifest: PluginManifest): number {
  const declared = manifest.capabilities ?? []
  return declared.includes("ui:fast-refresh")
    ? WIDGET_INTERVAL_FAST_FLOOR
    : WIDGET_INTERVAL_FLOOR
}

function auditChrome(entry: WidgetEntry, warnings: string[]): WidgetChrome {
  if (entry.chrome === undefined || entry.chrome === "card" || entry.chrome === "immersive")
    return entry.chrome ?? "card"
  warnings.push(`小组件 ${entry.id} 的 chrome 非法: ${String(entry.chrome)}, 回落 card`)
  return "card"
}

function clampSpan(entry: WidgetEntry, label: string, value: WidgetSpan | undefined, fallback: WidgetSpan, warnings: string[]): WidgetSpan {
  if (value === undefined || typeof value !== "object" || value === null)
    return fallback

  const w = Math.min(Math.max(Math.round(Number(value.w) || fallback.w), 1), GRID_COLUMNS)
  const h = Math.min(Math.max(Math.round(Number(value.h) || fallback.h), 1), 12)
  if (w !== value.w || h !== value.h)
    warnings.push(`小组件 ${entry.id} 的 ${label} 越界或非整数, 已夹到 ${w}x${h}`)
  return { w, h }
}

/** 归一化 min / max, 越界夹取; min 大于 max 时把 max 抬到 min */
function auditSpan(entry: WidgetEntry, warnings: string[]): { min: WidgetSpan, max: WidgetSpan } {
  const min = clampSpan(entry, "min", entry.min, DEFAULT_WIDGET_MIN, warnings)
  const max = clampSpan(entry, "max", entry.max, DEFAULT_WIDGET_MAX, warnings)
  if (min.w > max.w || min.h > max.h) {
    warnings.push(`小组件 ${entry.id} 的 min 大于 max, max 已抬到 ${min.w}x${min.h}`)
    return {
      min,
      max: {
        w: Math.max(min.w, max.w),
        h: Math.max(min.h, max.h),
      },
    }
  }
  return { min, max }
}

function auditModeGroup(entry: WidgetEntry, group: WidgetModeGroup, errors: string[]): WidgetModeGroup | null {
  if (typeof group?.id !== "string" || !WIDGET_ID_PATTERN.test(group.id)) {
    errors.push(`小组件 ${entry.id} 的 mode 组 id 非法: ${String(group?.id)}`)
    return null
  }
  if (typeof group.title !== "string" || group.title === "") {
    errors.push(`小组件 ${entry.id} 的 mode 组 ${group.id} 缺少 title`)
    return null
  }

  const seen = new Set<string>()
  const options: WidgetModeGroup["options"] = []
  for (const option of group.options ?? []) {
    if (typeof option?.id !== "string" || !WIDGET_ID_PATTERN.test(option.id)) {
      errors.push(`小组件 ${entry.id} 的 mode ${group.id}.${String(option?.id)} id 非法`)
      continue
    }
    if (seen.has(option.id)) {
      errors.push(`小组件 ${entry.id} 的 mode ${group.id}.${option.id} 重复`)
      continue
    }
    if (typeof option.title !== "string" || option.title === "") {
      errors.push(`小组件 ${entry.id} 的 mode ${group.id}.${option.id} 缺少 title`)
      continue
    }
    seen.add(option.id)
    options.push(option)
  }
  if (options.length === 0) {
    errors.push(`小组件 ${entry.id} 的 mode 组 ${group.id} 没有可用选项`)
    return null
  }

  return { id: group.id, title: group.title, options }
}

function auditModes(entry: WidgetEntry, errors: string[]): WidgetModeGroup[] {
  const seen = new Set<string>()
  const groups: WidgetModeGroup[] = []

  for (const group of entry.modes ?? []) {
    const audited = auditModeGroup(entry, group, errors)
    if (audited === null)
      continue
    if (seen.has(audited.id)) {
      errors.push(`小组件 ${entry.id} 的 mode 组重复: ${audited.id}`)
      continue
    }
    seen.add(audited.id)
    groups.push(audited)
  }

  return groups
}

function auditActions(entry: WidgetEntry, errors: string[]): WidgetAction[] {
  const seen = new Set<string>()
  const actions: WidgetAction[] = []

  for (const action of entry.actions ?? []) {
    if (typeof action?.id !== "string" || !WIDGET_ID_PATTERN.test(action.id)) {
      errors.push(`小组件 ${entry.id} 的 action id 非法: ${String(action?.id)}`)
      continue
    }
    if (seen.has(action.id)) {
      errors.push(`小组件 ${entry.id} 的 action id 重复: ${action.id}`)
      continue
    }
    if (typeof action.title !== "string" || action.title === "" || typeof action.run !== "function") {
      errors.push(`小组件 ${entry.id} 的 action ${action.id} 缺少 title 或 run`)
      continue
    }
    if (action.enabled !== undefined && typeof action.enabled !== "function") {
      errors.push(`小组件 ${entry.id} 的 action ${action.id} 的 enabled 需要是函数`)
      continue
    }
    if (action.icon !== undefined && typeof action.icon !== "string") {
      errors.push(`小组件 ${entry.id} 的 action ${action.id} 的 icon 需要是字符串`)
      continue
    }
    seen.add(action.id)
    actions.push(action)
  }

  return actions
}

function auditWidgets(definition: PluginDefinition, manifest: PluginManifest): { errors: string[], warnings: string[], widgets: WidgetEntry[] } {
  const floor = intervalFloor(manifest)
  const errors: string[] = []
  const warnings: string[] = []
  const widgets: WidgetEntry[] = []
  const seen = new Set<string>()

  for (const entry of definition.widget ?? []) {
    if (typeof entry?.id !== "string" || !WIDGET_ID_PATTERN.test(entry.id)) {
      errors.push(`小组件 id 非法: ${String(entry?.id)}`)
      continue
    }
    if (seen.has(entry.id)) {
      errors.push(`小组件 id 重复: ${entry.id}`)
      continue
    }
    if (typeof entry.view !== "function") {
      errors.push(`小组件 ${entry.id} 缺少 view`)
      continue
    }
    if (entry.interval !== undefined && entry.interval < floor)
      warnings.push(`小组件 ${entry.id} 的 interval 低于 ${floor}ms, 已夹住`)

    const modes = auditModes(entry, errors)
    const actions = auditActions(entry, errors)
    const chrome = auditChrome(entry, warnings)
    const span = auditSpan(entry, warnings)

    seen.add(entry.id)
    widgets.push({
      ...entry,
      chrome,
      modes,
      actions,
      min: span.min,
      max: span.max,
      interval: entry.interval === undefined
        ? undefined
        : Math.max(entry.interval, floor),
    })
  }

  return { errors, warnings, widgets }
}

function auditUi(definition: PluginDefinition, manifest: PluginManifest): { errors: string[], warnings: string[] } {
  if (manifest.ui === true && definition.ui == null) {
    return {
      errors: ["清单 ui 为 true, 但模块没有 ui 视图"],
      warnings: [],
    }
  }
  if (manifest.ui !== true && definition.ui != null) {
    return {
      errors: [],
      warnings: ["模块提供了 ui 视图, 但清单 ui 不是 true, 不会打开标签页"],
    }
  }
  return { errors: [], warnings: [] }
}

/** 校验并归一化插件定义, 结构性问题抛 EINVAL */
export function auditDefinition(input: unknown, manifest: PluginManifest): DefinitionAudit {
  const definition = readDefinition(input)
  const widgets = auditWidgets(definition, manifest)
  const ui = auditUi(definition, manifest)

  return {
    errors: [
      ...ui.errors,
      ...widgets.errors,
    ],
    warnings: [
      ...ui.warnings,
      ...widgets.warnings,
    ],
    definition: {
      ...definition,
      widget: widgets.widgets,
    },
  }
}
