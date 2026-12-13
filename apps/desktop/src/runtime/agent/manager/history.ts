import type { AgentClient } from "../client"
import type { AgentMessage } from "../protocol"
import type { LiveSession } from "./state"
import { toItems } from "../chat"
import { writeIndex } from "./index-file"
import { publish, pushNotice, store } from "./state"

export async function reloadHistory(session: LiveSession, client: AgentClient): Promise<void> {
  const state = await client.command<{ sessionFile?: string }>("get_state")
  if (state.sessionFile !== undefined)
    session.sessionFile = state.sessionFile

  try {
    const payload = await client.command<{ messages?: AgentMessage[] }>("get_messages")
    session.transcript.reset(toItems(payload.messages ?? []))
    store().setItems(session.id, session.transcript.snapshot())
  }
  catch {
    pushNotice(session, "warn", "刷新历史失败")
  }

  publish(session)
  void writeIndex()
}
