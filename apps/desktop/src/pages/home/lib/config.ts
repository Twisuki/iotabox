import type { WidgetPlacement, WidgetSpan } from "@iotabox/types"
import { DEFAULT_WIDGET_SPAN, GRID_COLUMNS } from "@iotabox/types"
import { bridge, hostPaths } from "@/runtime/host/state"
import { normalizeModes } from "./modes"

const FILE = "home.json"
const VERSION = 1

export const MAX_TOTAL = 32
export const MAX_PER_PLUGIN = 8

/** 旧版 `size` 字符串到 12 栅格跨度的折算表 */
const LEGACY_SIZES: Record<string, WidgetSpan> = {
  "1x1": { w: 3, h: 2 },
  "2x1": { w: 6, h: 2 },
  "2x2": { w: 6, h: 3 },
  "4x2": { w: 12, h: 3 },
  "4x4": { w: 12, h: 6 },
}

function clampNumber(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    return fallback
  return Math.min(Math.max(Math.round(value), 1), GRID_COLUMNS)
}

/** 把任意输入夹成合法跨度 */
export function clampSpan(w: unknown, h: unknown): WidgetSpan {
  return {
    w: clampNumber(w, DEFAULT_WIDGET_SPAN.w),
    h: clampNumber(h, DEFAULT_WIDGET_SPAN.h),
  }
}

/** 按小组件的 min / max 收拢跨度 */
export function fitSpan(span: WidgetSpan, min: unknown, max: unknown): WidgetSpan {
  const floor = clampSpan((min as Partial<WidgetSpan> | undefined)?.w, (min as Partial<WidgetSpan> | undefined)?.h)
  const ceil = {
    w: Math.max(floor.w, clampNumber((max as Partial<WidgetSpan> | undefined)?.w, GRID_COLUMNS)),
    h: Math.max(floor.h, clampNumber((max as Partial<WidgetSpan> | undefined)?.h, GRID_COLUMNS)),
  }
  return {
    w: Math.min(Math.max(span.w, floor.w), ceil.w),
    h: Math.min(Math.max(span.h, floor.h), ceil.h),
  }
}

function spanOf(raw: Record<string, unknown>): WidgetSpan {
  const legacy = typeof raw.size === "string"
    ? LEGACY_SIZES[raw.size]
    : undefined
  if (legacy !== undefined)
    return legacy
  return clampSpan(raw.w, raw.h)
}

function text(value: unknown): string | null {
  return typeof value === "string" && value !== ""
    ? value
    : null
}

function normalizeItem(input: unknown): WidgetPlacement | null {
  if (typeof input !== "object" || input === null)
    return null

  const raw = input as Record<string, unknown>
  const id = text(raw.id)
  const pluginId = text(raw.pluginId)
  const widgetId = text(raw.widgetId)
  if (id === null || pluginId === null || widgetId === null)
    return null

  const span = spanOf(raw)

  return {
    id,
    pluginId,
    widgetId,
    w: span.w,
    h: span.h,
    order: 0,
    modes: normalizeModes(raw.modes),
    config: raw.config ?? null,
    title: text(raw.title),
  }
}

/** 归一化摆放列表, 数组顺序即渲染顺序 */
export function normalize(parsed: unknown): WidgetPlacement[] {
  const widgets = (parsed as Partial<{ widgets: unknown }> | null)?.widgets
  if (!Array.isArray(widgets))
    return []

  return widgets
    .map(normalizeItem)
    .filter((item): item is WidgetPlacement => item !== null)
    .map((item, index) => ({ ...item, order: index }))
}

/** 主页配置放应用根目录, 与 snapshot.json 同级, 不占插件 store */
function configPath(): string {
  return `${hostPaths.root.replace(/[\\/]+$/u, "")}/${FILE}`
}

/** 读取摆放; 配置文件不存在时用 fallback 铺首次布局, 存在则以其为准 */
export async function readPlacements(fallback: () => WidgetPlacement[]): Promise<WidgetPlacement[]> {
  const text = await bridge.fs.readText(configPath()).catch(() => null)
  if (text === null)
    return fallback()

  try {
    return normalize(JSON.parse(text))
  }
  catch {
    return []
  }
}

let timer: ReturnType<typeof setTimeout> | null = null
let chain: Promise<void> = Promise.resolve()

/** 防抖落盘, 写入串行化 */
export function writePlacements(placements: WidgetPlacement[]): void {
  if (timer !== null)
    clearTimeout(timer)

  timer = setTimeout(() => {
    timer = null
    const payload: Record<string, unknown> = {
      version: VERSION,
      widgets: placements.map((item, index) => ({ ...item, order: index })),
    }
    const text = `${JSON.stringify(payload, null, 2)}\n`
    chain = chain.then(() => bridge.fs.writeText(configPath(), text)).catch(() => undefined)
  }, 300)
}

export function newPlacement(pluginId: string, widgetId: string, span: WidgetSpan): WidgetPlacement {
  return {
    id: `${pluginId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    pluginId,
    widgetId,
    w: span.w,
    h: span.h,
    order: 0,
    modes: {},
    config: null,
    title: null,
  }
}
