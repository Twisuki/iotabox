import { ICON_NAMES as ICONS } from "@iotabox/icons"
import { CAPABILITIES, CAPABILITY_LABELS, HIGH_RISK_CAPABILITIES } from "@iotabox/types"

const SHAPE = `先决定形态:
  需要常驻界面 (展示内容, 用户操作后还要留在页面里) -> ui: true, 默认导出 React 组件
  只做一件事 (转调其他插件, 启停实例, 发通知, 写数据) -> ui: false, 用 hooks.onInit 做事, 收尾调 ctx.self.stop()
  ui: false 的插件不需要自己提供入口: 用户在插件列表与主页卡片上点击即可启动, 做完立即退出.
  需求里"点一下做某事"通常属于后者, 不要额外做界面.`

const FILE_LAYOUT = `目录 (相对 agent 工作区):
  <id>/manifest.json        必需
  <id>/src/index.tsx        必需, ui 为 true 时默认导出 React 组件
  <id>/<id>.module.css      可选, 样式文件名必须是 <id>.module.css
构建产物落在 <id>/dist, 由 iotabox_plugin_build 生成, 再用 iotabox_plugin_install 安装.`

const MANIFEST_FIELDS = `manifest 字段:
  id            必需, 小写字母数字与连字符, 可用点分段
  name          必需, 展示名
  version       必需, 语义化版本
  hostApi       必需, 写 "^<宿主版本>" 或 "*"
  entry         可选, 默认 index.js
  ui            可选, 是否需要标签页界面
  multiInstance 可选, false 表示单例
  capabilities  可选, 申请的接口集合, 见下
  icon          可选, 取自图标清单, 未知值回落 plugin.puzzle
  autostart     可选, 是否随宿主自启动`

const API_CAPABILITIES = `常用接口与所需 capability (未声明时调用会 reject EPERM, 表现为插件静默失败):
  ctx.self.stop / abort, ctx.log, ctx.paths    默认授予, 无需声明
  ctx.toast                                    toast
  ctx.notify                                   notify
  ctx.alert                                    alert
  ctx.instances.start                          instances:start
  ctx.instances.stop                           instances:stop
  ctx.process.which / ctx.process.exec         process:exec
  ctx.process.spawn                            process:spawn
  ctx.process.open                             process:open
  ctx.task.create                              task:control
  ctx.tab.setTitle / setBadge / focus / close  tab:control
  ctx.store.plugin                             store:plugin
  ctx.store.instance                           store:instance
  ctx.fs.*                                     对应 fs:data / fs:temp / fs:cwd / fs:abs`

const TYPES = `类型与源码:
  @iotabox/types 只在编译期起作用, 构建时被擦除, 工作区里不会有它的 .d.ts.
  需要签名时看本指南的接口列表, 不要去文件系统里搜索类型声明, 更不要扫描全盘.`

const BUILD_RULES = `构建:
  esbuild 由宿主内置, 不要自行安装依赖或改动构建配置.
  以下裸标识符保持 external, 不要写进 dependencies: react, react-dom, react/jsx-runtime, react-dom/client, @iotabox/types, @iotabox/ui, @iotabox/icons.
  CSS Module 的类名会被重命名成 <id>_<class>, 因此文件名必须是 <id>.module.css, 否则不同插件的样式会冲突.
  构建失败会返回 esbuild 的 stderr, 直接按提示修源码即可.
  构建不安装也不弹窗, 可以反复跑直到通过; 安装是单独的一步, 会弹窗让用户确认清单与能力.
  每次构建都会先清空 <id>/dist 再写入, 不需要自己清理; 需要排查产物时直接读 dist 下的文件即可.`

const LAUNCHER = `启动外部程序:
  工具 iotabox_launch 直接可用, 参数: command, args, cwd, env, name.
  插件代码里等价接口: ctx.instances.start("launcher", { command, args?, cwd?, env?, name? }).
  启动是异步的: 调用成功只代表请求已转交, 成败由启动插件通过通知反馈, 不要轮询进程.
  需要解析命令路径时用 ctx.process.which.`

/** 生成给 agent 看的插件开发指南 */
export function pluginGuide(hostVersion: string): string {
  const capabilities = CAPABILITIES.map((name) => {
    const label = CAPABILITY_LABELS[name]
    const risk = HIGH_RISK_CAPABILITIES.includes(name)
      ? " [高危]"
      : ""
    return `  ${name.padEnd(20)} ${label}${risk}`
  }).join("\n")

  return [
    `iotabox 插件开发指南 (宿主 ${hostVersion})`,
    "",
    SHAPE,
    "",
    FILE_LAYOUT,
    "",
    MANIFEST_FIELDS,
    "",
    API_CAPABILITIES,
    "",
    TYPES,
    "",
    BUILD_RULES,
    "",
    LAUNCHER,
    "",
    "capability 清单:",
    capabilities,
    "",
    `图标清单: ${ICONS.join(", ")}`,
    "",
    "工作流: 先用 iotabox_plugin_template 生成骨架 (默认 ui: false, 需要界面时传 ui: true), 改 src/index.tsx 与 manifest.json, 反复调用 iotabox_plugin_build 直到编译通过, 再用 iotabox_plugin_install 安装.",
  ].join("\n")
}
