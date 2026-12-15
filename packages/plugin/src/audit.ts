import type { DeclaredCapability, PluginDefinition, PluginManifest, PluginSource, ViewComponent, WidgetAction, WidgetEntry, WidgetMode, WidgetSize } from "@iotabox/types"
import { BUILTIN_ONLY_CAPABILITIES, CAPABILITIES, ContextError, DEFAULT_WIDGET_SIZE, WIDGET_INTERVAL_FAST_FLOOR, WIDGET_INTERVAL_FLOOR, WIDGET_SIZES } from "@iotabox/types"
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

  return {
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

function auditSizes(entry: WidgetEntry, warnings: string[]): WidgetSize[] {
  const declared = entry.sizes ?? []
  const sizes = declared.filter(size => WIDGET_SIZES.includes(size))
  if (sizes.length === 0) {
    warnings.push(`小组件 ${entry.id} 的 sizes 为空或都不受支持, 回落 ${DEFAULT_WIDGET_SIZE}`)
    return [DEFAULT_WIDGET_SIZE]
  }
  if (sizes.length !== declared.length)
    warnings.push(`小组件 ${entry.id} 的部分尺寸不受支持, 已过滤`)
  return sizes
}

function auditModes(entry: WidgetEntry, errors: string[]): WidgetMode[] {
  const seen = new Set<string>()
  const modes: WidgetMode[] = []

  for (const mode of entry.modes ?? []) {
    if (typeof mode?.id !== "string" || !WIDGET_ID_PATTERN.test(mode.id)) {
      errors.push(`小组件 ${entry.id} 的 mode id 非法: ${String(mode?.id)}`)
      continue
    }
    if (seen.has(mode.id)) {
      errors.push(`小组件 ${entry.id} 的 mode id 重复: ${mode.id}`)
      continue
    }
    if (typeof mode.title !== "string" || mode.title === "") {
      errors.push(`小组件 ${entry.id} 的 mode ${mode.id} 缺少 title`)
      continue
    }
    seen.add(mode.id)
    modes.push(mode)
  }

  return modes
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

    seen.add(entry.id)
    widgets.push({
      ...entry,
      modes,
      actions,
      sizes: auditSizes(entry, warnings),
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
