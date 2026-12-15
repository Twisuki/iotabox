import type { WidgetPlacement, WidgetSize } from "@iotabox/types"
import { DEFAULT_WIDGET_SIZE, WIDGET_SIZES } from "@iotabox/types"
import { bridge, hostPaths } from "@/runtime/host/state"
import { normalizeModes } from "./modes"

const FILE = "home.json"
const VERSION = 1

export const MAX_TOTAL = 32
export const MAX_PER_PLUGIN = 8

function isSize(value: unknown): value is WidgetSize {
  return typeof value === "string" && (WIDGET_SIZES as readonly string[]).includes(value)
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

  return {
    id,
    pluginId,
    widgetId,
    size: isSize(raw.size)
      ? raw.size
      : DEFAULT_WIDGET_SIZE,
    order: 0,
    modes: normalizeModes(raw.modes),
    config: raw.config ?? null,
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

export function newPlacement(pluginId: string, widgetId: string, size: WidgetSize): WidgetPlacement {
  return {
    id: `${pluginId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    pluginId,
    widgetId,
    size,
    order: 0,
    modes: {},
    config: null,
  }
}
