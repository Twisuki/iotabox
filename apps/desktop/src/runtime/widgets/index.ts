import type { WidgetEntry } from "@iotabox/types"
import { HelloWidget } from "./hello"

/** 内置小组件使用的伪插件 id */
export const BUILTIN_PLUGIN_ID = "builtin"

export const BUILTIN_PLUGIN_NAME = "内置"

/** 内置小组件注册表, 与内置页面同级: 不过清单, 不查 capability */
export const builtinWidgets: WidgetEntry[] = [
  {
    id: "hello",
    name: "Hello World",
    icon: "plugin.puzzle",
    sizes: ["2x2", "4x2"],
    view: HelloWidget,
  },
]
