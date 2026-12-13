import type { ToolSpec } from "../types"
import { STRING } from "../schema"

export const SPECS: ToolSpec[] = [
  {
    name: "iotabox_plugins",
    bridge: "plugins.list",
    label: "iotabox plugins",
    description: "列出 iotabox 已安装的插件 (id, 名称, 版本, 来源, 是否启用). builtin 表示编译进宿主, 磁盘上没有目录, 不要去文件系统里找它; 启动插件前先用它确认插件 id",
    parameters: { type: "object", properties: {}, additionalProperties: false },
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
]
