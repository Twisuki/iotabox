import process from "node:process"

const BRIDGE = process.env.IOTABOX_BRIDGE_URL ?? ""
const SESSION = process.env.IOTABOX_AGENT_SESSION ?? ""
const TOKEN = process.env.IOTABOX_AGENT_TOKEN ?? ""
const TIMEOUT_MS = 30000

interface BridgeReply {
  ok?: boolean
  code?: string
  text?: string
}

interface PiTool {
  name: string
  label: string
  description: string
  parameters: Record<string, unknown>
  execute: (toolCallId: string, params: Record<string, unknown>) => Promise<{
    content: Array<{ type: string, text: string }>
    details: Record<string, unknown>
    isError?: boolean
  }>
}

interface PiApi {
  registerTool: (tool: PiTool) => void
}

interface ToolSpec {
  name: string
  bridge: string
  label: string
  description: string
  parameters: Record<string, unknown>
}

const STRING = { type: "string" }

const SPECS: ToolSpec[] = [
  {
    name: "iotabox_plugins",
    bridge: "plugins.list",
    label: "iotabox plugins",
    description: "列出 iotabox 插件及其来源与启用状态",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "iotabox_instances",
    bridge: "instances.list",
    label: "iotabox instances",
    description: "列出当前运行中的 iotabox 实例",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "iotabox_start_instance",
    bridge: "instances.start",
    label: "iotabox start instance",
    description: "启动一个 iotabox 插件实例, 需要用户确认",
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
    name: "iotabox_set_plugin",
    bridge: "plugins.setEnabled",
    label: "iotabox set plugin",
    description: "启用或禁用插件, 需要用户确认",
    parameters: {
      type: "object",
      properties: {
        plugin: { ...STRING, description: "插件 id" },
        enabled: { type: "boolean", description: "省略表示启用" },
      },
      required: ["plugin"],
      additionalProperties: false,
    },
  },
  {
    name: "iotabox_rescan_plugins",
    bridge: "plugins.rescan",
    label: "iotabox rescan plugins",
    description: "重扫插件目录, 需要用户确认",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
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

const NAMES = SPECS.map(spec => spec.name)

async function forward(bridgeTool: string, args: Record<string, unknown>): Promise<BridgeReply> {
  if (BRIDGE === "")
    return { ok: false, code: "EUNAVAILABLE", text: "宿主工具通道未配置" }

  const response = await fetch(BRIDGE, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      session: SESSION,
      token: TOKEN,
      tool: bridgeTool,
      args,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })

  return await response.json() as BridgeReply
}

export default function (pi: PiApi): void {
  for (const spec of SPECS) {
    pi.registerTool({
      name: spec.name,
      label: spec.label,
      description: spec.description,
      parameters: spec.parameters,
      async execute(_toolCallId, params) {
        try {
          const reply = await forward(spec.bridge, params ?? {})
          return {
            content: [
              { type: "text", text: reply.text ?? "宿主没有返回内容" },
            ],
            details: { code: reply.code ?? null },
            isError: reply.ok !== true,
          }
        }
        catch (error) {
          return {
            content: [
              { type: "text", text: `宿主不可达: ${String(error)}` },
            ],
            details: { code: "EUNAVAILABLE" },
            isError: true,
          }
        }
      },
    })
  }
}

export { NAMES }
