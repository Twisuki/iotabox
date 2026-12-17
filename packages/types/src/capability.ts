export const CAPABILITIES = [
  "fs:data",
  "fs:temp",
  "fs:cwd",
  "fs:abs",
  "process:exec",
  "process:spawn",
  "process:open",
  "instances:start",
  "instances:stop",
  "instances:reactivate",
  "endpoints:expose",
  "endpoints:invoke",
  "net:http",
  "net:ws",
  "registry:self",
  "registry:all",
  "ui:control",
  "ui:fast-refresh",
  "task:control",
  "toast",
  "notify",
  "alert",
  "store:instance",
  "store:plugin",
  "store:global:read",
  "store:global:write",
  "host:manage",
  "agent:run",
  "agent:write",
  "agent:exec",
  "agent:abs",
] as const

export type Capability = (typeof CAPABILITIES)[number]

export type TargetCapability = `endpoints:invoke:${string}`

export type DeclaredCapability = Capability | TargetCapability

/** capability 的中文名称, 用于界面展示 */
export const CAPABILITY_LABELS: Record<Capability, string> = {
  "fs:data": "读写数据目录",
  "fs:temp": "读写临时目录",
  "fs:cwd": "读写工作目录",
  "fs:abs": "读写任意路径",
  "process:exec": "执行命令",
  "process:spawn": "启动子进程",
  "process:open": "打开文件或链接",
  "instances:start": "启动插件实例",
  "instances:stop": "停止插件实例",
  "instances:reactivate": "重新激活实例",
  "endpoints:expose": "暴露端点",
  "endpoints:invoke": "调用端点",
  "net:http": "发起网络请求",
  "net:ws": "建立 WebSocket 连接",
  "registry:self": "查看自身实例",
  "registry:all": "查看全部插件",
  "ui:control": "控制标签页与小组件",
  "ui:fast-refresh": "放宽刷新间隔",
  "task:control": "创建与更新任务",
  "toast": "弹出提示",
  "notify": "发送通知",
  "alert": "弹出确认框",
  "store:instance": "实例级存储",
  "store:plugin": "插件级存储",
  "store:global:read": "读取全局存储",
  "store:global:write": "写入全局存储",
  "host:manage": "管理宿主",
  "agent:run": "启动 agent 会话",
  "agent:write": "agent 可写入文件",
  "agent:exec": "agent 可执行命令",
  "agent:abs": "agent 可用任意工作目录",
}

/** 需要用户特别当心的能力: 会绕过数据目录与插件边界 */
export const HIGH_RISK_CAPABILITIES: readonly DeclaredCapability[] = [
  "fs:abs",
  "process:exec",
  "process:spawn",
  "process:open",
]

/** 返回 capability 的中文名称, 目标能力与未知能力降级为可读字符串 */
export function capabilityLabel(capability: DeclaredCapability): string {
  if (capability.startsWith("endpoints:invoke:"))
    return `调用端点 ${capability.slice("endpoints:invoke:".length)}`
  return (CAPABILITY_LABELS as Record<string, string>)[capability] ?? capability
}

export const BUILTIN_ONLY_CAPABILITIES = [
  "registry:all",
  "store:global:write",
  "host:manage",
] as const satisfies readonly Capability[]
