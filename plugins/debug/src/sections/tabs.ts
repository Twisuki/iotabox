export type DebugTab = "basic" | "capability" | "process" | "net"

/** 栏目顺序 */
export const DEBUG_TABS: readonly DebugTab[] = [
  "basic",
  "capability",
  "process",
  "net",
]

const META: Record<DebugTab, { label: string, description: string }> = {
  basic: { label: "基础", description: "实例信息, 通知与通用操作" },
  capability: { label: "能力", description: "任务, 端点与 Agent 会话" },
  process: { label: "进程", description: "启动器与子进程演示" },
  net: { label: "网络", description: "HTTP 与 WebSocket 请求" },
}

/** 返回栏目的标题与描述 */
export function tabMeta(id: DebugTab): { label: string, description: string } {
  return META[id]
}
