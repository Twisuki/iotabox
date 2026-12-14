import type { Context } from "./context"
import type { InstanceHooks } from "./instance"

/** 小组件允许的尺寸 */
export type WidgetSize = "1x1" | "2x1" | "2x2" | "4x2" | "4x4"

export const WIDGET_SIZES: readonly WidgetSize[] = [
  "1x1",
  "2x1",
  "2x2",
  "4x2",
  "4x4",
]

export const DEFAULT_WIDGET_SIZE: WidgetSize = "2x2"

/** 定时重挂载的下界, 声明 ui:fast-refresh 后放开到下面的快档 */
export const WIDGET_INTERVAL_FLOOR = 30_000

export const WIDGET_INTERVAL_FAST_FLOOR = 1_000

/** 标签页与小组件共用的视图签名 */
export type ViewComponent = (props: { ctx: Context }) => unknown

export interface WidgetEntry {
  /** 插件内唯一 */
  id: string
  name: string
  /** 图标名, 缺省回落到插件图标 */
  icon?: string
  /** 允许的尺寸, 第一个是默认值 */
  sizes: WidgetSize[]
  /** 定时重挂载的间隔, 毫秒 */
  interval?: number
  view: ViewComponent
}

/** 插件的全部行为: 生命周期, 标签页视图与小组件 */
export interface PluginDefinition {
  hooks?: InstanceHooks
  /** 标签页视图, null 或省略表示没有标签页 */
  ui?: ViewComponent | null
  widget?: WidgetEntry[]
}

/** 插件模块的命名空间, 默认导出即插件定义 */
export interface PluginModule {
  default?: PluginDefinition
}

/** 主页上一次小组件摆放 */
export interface WidgetPlacement {
  id: string
  pluginId: string
  widgetId: string
  size: WidgetSize
  order: number
  config: unknown
}
