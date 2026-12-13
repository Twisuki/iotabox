import type { AgentToolDeps } from "./types"

let deps: AgentToolDeps | null = null

export function configureAgentTools(next: AgentToolDeps): void {
  deps = next
}

export function requireDeps(): AgentToolDeps {
  if (deps === null)
    throw new Error("Tool bridge is not ready")
  return deps
}

export function text(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim() === "")
    throw new Error(`Missing argument ${field}`)
  return value
}
