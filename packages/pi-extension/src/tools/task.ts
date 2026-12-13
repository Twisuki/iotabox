import type { ToolSpec } from "../types"
import { STRING } from "../schema"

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
        progress: { type: "number", description: "Progress from 0 to 1, omitted means indeterminate" },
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
          type: ["number", "null"],
          description: "Progress from 0 to 1, null clears the progress",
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
