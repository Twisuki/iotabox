import type { ToolSpec } from "../types"
import { STRING } from "../schema"

const PROGRESS_SHAPE = {
  type: ["number", "object"],
  properties: {
    value: { type: "number", description: "0 to 1; omit for an indeterminate bar" },
    label: { type: "string", description: "Text next to the bar" },
  },
}

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_task_create",
    bridge: "task.create",
    label: "iotabox task create",
    description: "Create a task in the task list so the user can follow progress",
    parameters: {
      type: "object",
      properties: {
        title: { ...STRING, description: "Task title" },
        detail: { ...STRING, description: "One-line detail" },
        progress: {
          ...PROGRESS_SHAPE,
          description: "Omit for no bar; pass an empty object for an indeterminate bar; pass a number 0 to 1 or { value, label } for a determinate one",
        },
      },
      required: ["title"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_task_update",
    bridge: "task.update",
    label: "iotabox task update",
    description: "Update a task's title, detail or progress",
    parameters: {
      type: "object",
      properties: {
        task: { ...STRING, description: "Task id" },
        title: { ...STRING, description: "New title" },
        detail: { ...STRING, description: "New detail" },
        progress: {
          ...PROGRESS_SHAPE,
          type: ["number", "object", "null"],
          description: "A number 0 to 1, an object { value, label } where an empty object means indeterminate, or null to remove the bar; omit to leave it unchanged",
        },
      },
      required: ["task"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_task_finish",
    bridge: "task.finish",
    label: "iotabox task finish",
    description: "Finish a task; on failure it is marked red in the task list",
    parameters: {
      type: "object",
      properties: {
        task: { ...STRING, description: "Task id" },
        failed: { type: "boolean", description: "true marks the task as failed" },
      },
      required: ["task"],
      additionalProperties: false,
    },
  },
]
