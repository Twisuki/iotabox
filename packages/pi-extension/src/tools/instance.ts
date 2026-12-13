import type { ToolSpec } from "../types"
import { STRING } from "../schema"

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_instances",
    bridge: "instances.list",
    label: "iotabox instances",
    description: "列出当前运行中的实例 (插件 id 与实例 id). 没有运行中的实例不等于没有插件, 插件清单用 iotabox_plugins 查",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },

  {
    name: "iotabox_start_instance",
    bridge: "instances.start",
    label: "iotabox start instance",
    description: "启动一个 iotabox 插件实例, 插件 id 从 iotabox_plugins 获取, 需要用户确认. 启动结果异步, 成败以通知告知, 不要轮询进程. 启动外部程序请用 iotabox_launch",
    parameters: {
      type: "object",
      properties: {
        plugin: { ...STRING, description: "插件 id" },
        payload: {
          type: ["object", "null"],
          description: "传给插件的启动参数, 可省略",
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
    description: "停止一个运行中的实例, 需要用户确认",
    parameters: {
      type: "object",
      properties: {
        instance: { ...STRING, description: "实例 id" },
      },
      required: ["instance"],
      additionalProperties: false,
    },
  },
]
