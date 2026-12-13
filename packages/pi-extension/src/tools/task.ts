import type { ToolSpec } from "../types"
import { STRING } from "../schema"

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_task_create",
    bridge: "task.create",
    label: "iotabox task create",
    description: "在任务列表里创建一条任务, 用于让用户看到进展",
    parameters: {
      type: "object",
      properties: {
        title: { ...STRING, description: "任务标题" },
        detail: { ...STRING, description: "一行详情" },
        progress: { type: "number", description: "0 到 1 的进度, 省略表示不确定进度" },
      },
      required: ["title"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_task_update",
    bridge: "task.update",
    label: "iotabox task update",
    description: "更新任务的标题, 详情或进度",
    parameters: {
      type: "object",
      properties: {
        task: { ...STRING, description: "任务 id" },
        title: { ...STRING, description: "新标题" },
        detail: { ...STRING, description: "新详情" },
        progress: {
          type: ["number", "null"],
          description: "0 到 1 的进度, null 表示去掉进度",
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
    description: "结束任务, 失败时在任务列表里标红",
    parameters: {
      type: "object",
      properties: {
        task: { ...STRING, description: "任务 id" },
        failed: { type: "boolean", description: "true 表示失败" },
      },
      required: ["task"],
      additionalProperties: false,
    },
  },
]
