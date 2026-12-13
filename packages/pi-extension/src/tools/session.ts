import type { ToolSpec } from "../types"
import { STRING } from "../schema"

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_tabs",
    bridge: "tabs.list",
    label: "iotabox tabs",
    description: "列出当前打开的标签页",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },

  {
    name: "iotabox_focus_tab",
    bridge: "tab.focus",
    label: "iotabox focus tab",
    description: "切换到某个标签页",
    parameters: {
      type: "object",
      properties: {
        tab: { ...STRING, description: "标签页 id" },
      },
      required: ["tab"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_close_tab",
    bridge: "tab.close",
    label: "iotabox close tab",
    description: "关闭某个标签页, 会终止其中的插件实例, 需要用户确认",
    parameters: {
      type: "object",
      properties: {
        tab: { ...STRING, description: "标签页 id" },
      },
      required: ["tab"],
      additionalProperties: false,
    },
  },
]
