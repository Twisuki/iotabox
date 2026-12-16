import type { WidgetEntry, WidgetPlacement } from "@iotabox/types"
import { ClockWidget } from "./clock"
import { HelloWidget } from "./hello"
import { LauncherWidget } from "./launcher"
import { RecentWidget } from "./recent"
import { SessionWidget } from "./session"

/** 内置小组件使用的伪插件 id */
export const BUILTIN_PLUGIN_ID = "builtin"

export const BUILTIN_PLUGIN_NAME = "内置"

/** 内置小组件的视图不接 ctx, 只拿摆放与已解析的模式 */
export interface BuiltinWidgetProps {
  placement: WidgetPlacement
  modes: Record<string, string>
}

/** 内置小组件注册表, 与内置页面同级: 不过清单, 不查 capability */
export const builtinWidgets: WidgetEntry[] = [
  {
    id: "hello",
    name: "Hello World",
    icon: "plugin.puzzle",
    view: HelloWidget,
  },
  {
    id: "clock",
    name: "时钟",
    icon: "content.clock",
    chrome: "immersive",
    min: { w: 4, h: 2 },
    modes: [
      {
        id: "face",
        title: "表面",
        options: [
          { id: "digital", title: "数字" },
          { id: "analog", title: "指针" },
        ],
      },
      {
        id: "seconds",
        title: "秒",
        options: [
          { id: "show", title: "显示" },
          { id: "hide", title: "隐藏" },
        ],
      },
    ],
    view: ClockWidget as unknown as WidgetEntry["view"],
  },
  {
    id: "launcher",
    name: "插件启动器",
    icon: "plugin.rocket",
    min: { w: 4, h: 2 },
    view: LauncherWidget as unknown as WidgetEntry["view"],
  },
  {
    id: "recent",
    name: "最近标签",
    icon: "shell.instances",
    view: RecentWidget as unknown as WidgetEntry["view"],
  },
  {
    id: "session",
    name: "Agent 会话状态",
    icon: "content.message",
    view: SessionWidget as unknown as WidgetEntry["view"],
  },
]
