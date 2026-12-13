import type { ToolSpec } from "../types"
import { STRING } from "../schema"

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_notify",
    bridge: "notify",
    label: "iotabox notify",
    description: "向用户发送一条通知, 会留在顶栏通知列表",
    parameters: {
      type: "object",
      properties: {
        title: { ...STRING, description: "通知标题" },
        body: { ...STRING, description: "通知正文" },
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
    description: "弹出一条轻量提示, 几秒后自动消失, 不进通知列表",
    parameters: {
      type: "object",
      properties: {
        title: { ...STRING, description: "提示标题" },
        body: { ...STRING, description: "提示正文" },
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
    description: "通过内置启动插件 launcher 启动一个外部程序, 需要用户确认. 只负责启动, 不等待退出",
    parameters: {
      type: "object",
      properties: {
        command: { ...STRING, description: "可执行文件路径或 PATH 中的命令名" },
        args: {
          type: "array",
          items: { type: "string" },
          description: "命令行参数",
        },
        cwd: { ...STRING, description: "工作目录" },
        env: { type: "object", description: "额外环境变量, 键值都是字符串" },
        name: { ...STRING, description: "提示文案里显示的展示名" },
      },
      required: ["command"],
      additionalProperties: false,
    },
  },

  {
    name: "iotabox_guide",
    bridge: "guide",
    label: "iotabox guide",
    description: "返回 iotabox 插件开发契约: 目录结构, manifest 字段, 构建规则, launcher 调用方式, capability 与图标清单. 写插件前先看它",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
]
