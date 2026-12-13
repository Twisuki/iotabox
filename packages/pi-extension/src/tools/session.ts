import type { ToolSpec } from "../types"
import { STRING } from "../schema"

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_tabs",
    bridge: "tabs.list",
    label: "iotabox tabs",
    description: "List open tabs",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },

  {
    name: "iotabox_focus_tab",
    bridge: "tab.focus",
    label: "iotabox focus tab",
    description: "Switch to a tab",
    parameters: {
      type: "object",
      properties: {
        tab: { ...STRING, description: "Tab id" },
      },
      required: ["tab"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_close_tab",
    bridge: "tab.close",
    label: "iotabox close tab",
    description: "Close a tab, which stops the plugin instance in it. Asks the user to confirm",
    parameters: {
      type: "object",
      properties: {
        tab: { ...STRING, description: "Tab id" },
      },
      required: ["tab"],
      additionalProperties: false,
    },
  },
]
