import { closeProcess } from "./process"
import { live, store } from "./state"

const IDLE_TIMEOUT_MS = 5 * 60 * 1000
const SWEEP_INTERVAL_MS = 60 * 1000

function sweep(): void {
  const now = Date.now()

  for (const session of live.values()) {
    if (session.client === null || session.status === "running" || session.subscribers.size > 0)
      continue
    if (session.ephemeral)
      continue
    if (now - session.lastActiveAt < IDLE_TIMEOUT_MS)
      continue
    if (store().activeId === session.id)
      continue

    void closeProcess(session)
  }
}

let sweeper: ReturnType<typeof setInterval> | null = null

export function startAgentLifecycle(): void {
  if (sweeper !== null)
    return
  sweeper = setInterval(sweep, SWEEP_INTERVAL_MS)
}
