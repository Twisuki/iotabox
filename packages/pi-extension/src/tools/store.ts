import type { ToolSpec } from "../types"
import { STRING } from "../schema"

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_store_get",
    bridge: "store.get",
    label: "iotabox store get",
    description: "读取当前插件的一份持久化数据",
    parameters: {
      type: "object",
      properties: {
        key: { ...STRING, description: "键名" },
      },
      required: ["key"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_store_set",
    bridge: "store.set",
    label: "iotabox store set",
    description: "写入当前插件的一份持久化数据",
    parameters: {
      type: "object",
      properties: {
        key: { ...STRING, description: "键名" },
        value: {
          type: [
            "object",
            "array",
            "string",
            "number",
            "boolean",
            "null",
          ],
          description: "可 JSON 序列化的值",
        },
      },
      required: ["key"],
      additionalProperties: false,
    },
  },
]
