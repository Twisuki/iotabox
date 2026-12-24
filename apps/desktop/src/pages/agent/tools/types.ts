import type { IconName } from "@iotabox/icons"
import type { ComponentType } from "react"
import type { ToolPhase, ToolResult } from "@/runtime/agent/chat"

/** presenter 能读到的全部输入, 由壳体从 ToolPart 与会话状态组装 */
export interface ToolContext {
  /** 工具原名 */
  name: string
  /** 解析成功的参数对象, 流式阶段为 null */
  args: unknown
  /** 参数原文, 流式阶段是半截 JSON */
  rawArgs: string
  result: ToolResult | null
  /** 运行中的实时结果 */
  partial: ToolResult | null
  phase: ToolPhase
  /** 已耗时: 运行中为 now - startedAt, 完成为 durationMs, 都没有为 null */
  elapsed: number | null
  durationMs: number | null
  /** 运行中每秒推进的当前时间, 由外层统一注入 */
  now: number
  /** 会话 cwd 下的相对路径; 不在 cwd 内或为空返回 null */
  rel: (path: string | null | undefined) => string | null
}

/** 尾部元信息的语气 */
export type MetaTone = "muted" | "danger" | "warning" | "success"

/** 折叠态尾部元信息 */
export interface Meta {
  text: string
  tone?: MetaTone
  /** 等宽数字, 用于时间, 行数, 退出码 */
  numeric?: boolean
}

/** 折叠态一行摘要 */
export interface Summary {
  icon?: IconName
  /** 动作词 */
  title: string
  /** 主要对象: 相对路径, 命令行, 匹配模式 */
  target?: string | null
  /** 尾部槽位, 顺序渲染, 右对齐 */
  meta?: Meta[]
}

/** 展开态正文 */
export type Body = ComponentType<{ ctx: ToolContext }>

export interface Presenter {
  /** 返回 null 表示此上下文处理不了, 交回下一个候选 */
  summary?: (ctx: ToolContext) => Summary | null
  /** 省略时用兜底正文 */
  body?: Body
}
