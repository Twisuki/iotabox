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

/** 一个模式选项 */
export interface WidgetMode {
  id: string
  title: string
}

/** 一组互斥模式, 菜单顶部每组的单选行 */
export interface WidgetModeGroup {
  /** 组 id, 也是 placement.modes 的键 */
  id: string
  /** 组标题, 菜单里作为小标签 */
  title: string
  /** 选项, 第一个是默认值 */
  options: WidgetMode[]
}

/** 小组件外壳样式: card 带 header 与两段底色, immersive 铺满无 header */
export type WidgetChrome = "card" | "immersive"

/** 小组件追加到菜单列表区的操作 */
export interface WidgetAction {
  id: string
  title: string
  /** 图标名; 给了就作为 header 上的常驻按钮, 不给则只进三点菜单 */
  icon?: string
  /** 返回 false 时置灰 */
  enabled?: (ctx: Context) => boolean
  run: (ctx: Context) => void | Promise<void>
}

export interface WidgetEntry {
  /** 插件内唯一 */
  id: string
  name: string
  /** 图标名, 缺省回落到插件图标 */
  icon?: string
  /** 外壳样式, 默认 card; 编辑态一律显示 header */
  chrome?: WidgetChrome
  /** 允许的尺寸, 第一个是默认值 */
  sizes: WidgetSize[]
  /** 定时重挂载的间隔, 毫秒 */
  interval?: number
  /** 互斥模式组, 菜单顶部每组一行单选 */
  modes?: WidgetModeGroup[]
  /** 追加到菜单列表区的操作 */
  actions?: WidgetAction[]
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
  /** 每组选中的模式 id, 缺省按组的第一个选项 */
  modes: Record<string, string>
  config: unknown
}

/** 小组件实例的 self.args 形状 */
export interface WidgetArgs {
  modes: Record<string, string>
  config: unknown
}
