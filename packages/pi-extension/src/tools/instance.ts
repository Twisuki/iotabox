import type { ToolSpec } from "../types"
import { STRING } from "../schema"

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_instances",
    bridge: "instances.list",
    label: "iotabox instances",
    description: "List running instances (plugin id and instance id). No running instance does not mean no plugin; use iotabox_plugins for the plugin list",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },

  {
    name: "iotabox_start_instance",
    bridge: "instances.start",
    label: "iotabox start instance",
    description: "Start an iotabox plugin instance. Get the plugin id from iotabox_plugins. Asks the user to confirm. Startup is asynchronous: success or failure arrives as a notification, so do not poll the process. Use iotabox_launch to start external programs",
    parameters: {
      type: "object",
      properties: {
        plugin: { ...STRING, description: "Plugin id" },
        payload: {
          type: ["object", "null"],
          description: "Startup payload passed to the plugin, optional",
        },
      },
      required: ["plugin"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_stop_instance",
    bridge: "instances.stop",
    label: "iotabox stop instance",
    description: "Stop a running instance. Asks the user to confirm",
    parameters: {
      type: "object",
      properties: {
        instance: { ...STRING, description: "Instance id" },
      },
      required: ["instance"],
      additionalProperties: false,
    },
  },
]
