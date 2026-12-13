import type { ToolSpec } from "../types"
import { STRING } from "../schema"

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_store_get",
    bridge: "store.get",
    label: "iotabox store get",
    description: "Read one persisted value of the current plugin",
    parameters: {
      type: "object",
      properties: {
        key: { ...STRING, description: "Key" },
      },
      required: ["key"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_store_set",
    bridge: "store.set",
    label: "iotabox store set",
    description: "Write one persisted value of the current plugin",
    parameters: {
      type: "object",
      properties: {
        key: { ...STRING, description: "Key" },
        value: {
          type: [
            "object",
            "array",
            "string",
            "number",
            "boolean",
            "null",
          ],
          description: "A JSON-serializable value",
        },
      },
      required: ["key"],
      additionalProperties: false,
    },
  },
]
