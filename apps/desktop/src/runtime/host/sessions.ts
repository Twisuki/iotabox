import type { SandboxSession } from "../sandbox/session"

const sessions = new Map<string, SandboxSession>()

export function setSession(instanceId: string, session: SandboxSession): void {
  sessions.set(instanceId, session)
}

export function sessionOf(instanceId: string): SandboxSession | undefined {
  return sessions.get(instanceId)
}

export function removeSession(instanceId: string): void {
  sessions.delete(instanceId)
}
