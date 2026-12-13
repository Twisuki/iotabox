import type { AgentCommand, ModelInfo } from "../protocol"
import type { LiveSession } from "./state"
import type { AgentUsage } from "@/stores/agent"
import { store } from "./state"

export interface SessionState {
  sessionFile?: string
  thinkingLevel?: string
  model?: { id?: string, provider?: string }
  autoCompactionEnabled?: boolean
  isStreaming?: boolean
}

export interface SessionStats {
  cost?: number
  contextUsage?: {
    tokens: number | null
    contextWindow: number
    percent: number | null
  }
}

export function usageOf(stats: SessionStats): AgentUsage | null {
  const context = stats.contextUsage
  if (context === undefined)
    return null

  return {
    // 压缩刚结束时 pi 还拿不到新的上下文数, 按 0 处理, 下一轮会恢复
    percent: context.percent === null
      ? 0
      : Math.round(context.percent),
    tokens: context.tokens ?? 0,
    contextWindow: context.contextWindow,
    cost: stats.cost ?? 0,
  }
}

/** 拉取 token 与花费统计, 没有可用上下文时保留上一次的值 */
export async function refreshStats(session: LiveSession): Promise<void> {
  const client = session.client
  if (client === null)
    return

  try {
    const stats = await client.command<SessionStats>("get_session_stats")
    const usage = usageOf(stats)
    if (usage !== null)
      store().setRuntime(session.id, { usage })
  }
  catch {
  }
}

export async function loadRuntime(session: LiveSession): Promise<void> {
  const client = session.client
  if (client === null)
    return

  const [models, levels, commands, state, stats] = await Promise.all([
    client.command<{ models?: ModelInfo[] }>("get_available_models").catch(() => ({ models: [] })),
    client.command<{ levels?: string[] }>("get_available_thinking_levels").catch(() => ({ levels: [] })),
    client.command<{ commands?: AgentCommand[] }>("get_commands").catch(() => ({ commands: [] })),
    client.command<SessionState>("get_state").catch((): SessionState => ({})),
    client.command<SessionStats>("get_session_stats").catch((): SessionStats => ({})),
  ])

  const current = store().runtime[session.id]
  const autoRetry = current?.autoRetry ?? true
  void client.command("set_auto_retry", { enabled: autoRetry }).catch(() => undefined)

  store().setRuntime(session.id, {
    models: models.models ?? [],
    levels: levels.levels ?? [],
    commands: commands.commands ?? [],
    thinking: state.thinkingLevel ?? null,
    usage: usageOf(stats),
    autoCompaction: state.autoCompactionEnabled ?? true,
    autoRetry,
  })
}
