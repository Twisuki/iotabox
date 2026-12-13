import type { ToolSpec } from "../types"
import { STRING } from "../schema"

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_notify",
    bridge: "notify",
    label: "iotabox notify",
    description: "Send the user a notification; it stays in the top bar notification list",
    parameters: {
      type: "object",
      properties: {
        title: { ...STRING, description: "Notification title" },
        body: { ...STRING, description: "Notification body" },
        level: {
          type: "string",
          enum: ["info", "success", "warn", "error"],
        },
      },
      required: ["title"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_toast",
    bridge: "toast",
    label: "iotabox toast",
    description: "Show a lightweight toast that disappears after a few seconds and is not kept in the notification list",
    parameters: {
      type: "object",
      properties: {
        title: { ...STRING, description: "Toast title" },
        body: { ...STRING, description: "Toast body" },
        level: {
          type: "string",
          enum: ["info", "success", "warn", "error"],
        },
      },
      required: ["title"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_launch",
    bridge: "launch",
    label: "iotabox launch",
    description: "Start an external program through the builtin launcher plugin. Asks the user to confirm. It only starts the program and does not wait for exit",
    parameters: {
      type: "object",
      properties: {
        command: { ...STRING, description: "Executable path or a command name from PATH" },
        args: {
          type: "array",
          items: { type: "string" },
          description: "Command line arguments",
        },
        cwd: { ...STRING, description: "Working directory" },
        env: { type: "object", description: "Extra environment variables, keys and values are strings" },
        name: { ...STRING, description: "Display name used in messages" },
      },
      required: ["command"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_guide",
    bridge: "guide",
    label: "iotabox guide",
    description: "Return the iotabox plugin contract: directory layout, manifest fields, build rules, how to call launcher, capability and icon lists. Read it before writing a plugin",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
]
