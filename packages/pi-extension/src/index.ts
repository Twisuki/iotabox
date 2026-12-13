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
    description: "列出 iotabox 已安装的插件 (id, 名称, 版本, 来源, 是否启用). builtin 表示编译进宿主, 磁盘上没有目录, 不要去文件系统里找它; 启动插件前先用它确认插件 id",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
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
  {
    name: "iotabox_plugin_template",
    bridge: "plugin.template",
    label: "iotabox plugin template",
    description: "在 agent 工作区生成插件骨架. 默认生成无界面的服务型插件 (ui: false); 需要常驻界面时传 ui: true",
    parameters: {
      type: "object",
      properties: {
        id: { ...STRING, description: "插件 id, 小写字母数字与连字符" },
        name: { ...STRING, description: "展示名, 省略时用 id" },
        ui: { type: "boolean", description: "true 生成带界面的插件, 省略或 false 生成服务型插件" },
      },
      required: ["id"],
      additionalProperties: false,
    },
  },
  {
    name: "iotabox_plugin_build",
    bridge: "plugin.build",
    label: "iotabox plugin build",
    description: "编译 agent 工作区目录里的插件, 不安装. 目录内需有 manifest.json 与 src/index.tsx, 样式文件必须是 <id>.module.css; 编译失败时返回 esbuild 的错误输出, 可反复调用以修错. 产物就绪后用 iotabox_plugin_install 安装",
    parameters: {
      type: "object",
      properties: {
        dir: { ...STRING, description: "相对 agent 工作区的目录名" },
      },
      required: ["dir"],
      additionalProperties: false,
    },
  },
  {
    name: "iotabox_plugin_install",
    bridge: "plugin.install",
    label: "iotabox plugin install",
    description: "把编译好的插件安装到宿主, 需要用户确认. 会弹窗展示清单与申请的能力; 同 id 已安装时改为更新并重载实例. 编译用 iotabox_plugin_build",
    parameters: {
      type: "object",
      properties: {
        dir: { ...STRING, description: "相对 agent 工作区的目录名" },
      },
      required: ["dir"],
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
    name: "iotabox_remove_plugin",
    bridge: "plugins.remove",
    label: "iotabox remove plugin",
    description: "移除已安装的外部插件, 需要用户确认. 会终止该插件的全部实例并删除安装记录; 内置插件不可移除",
    parameters: {
      type: "object",
      properties: {
        plugin: { ...STRING, description: "插件 id" },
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
    name: "iotabox_tabs",
    bridge: "tabs.list",
    label: "iotabox tabs",
    description: "列出当前打开的标签页",
    parameters: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "iotabox_focus_tab",
    bridge: "tab.focus",
    label: "iotabox focus tab",
    description: "切换到某个标签页",
    parameters: {
      type: "object",
      properties: {
        tab: { ...STRING, description: "标签页 id" },
      },
      required: ["tab"],
      additionalProperties: false,
    },
  },
  {
    name: "iotabox_close_tab",
    bridge: "tab.close",
    label: "iotabox close tab",
    description: "关闭某个标签页, 会终止其中的插件实例, 需要用户确认",
    parameters: {
      type: "object",
      properties: {
        tab: { ...STRING, description: "标签页 id" },
      },
      required: ["tab"],
      additionalProperties: false,
    },
  },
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
