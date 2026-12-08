export interface LaunchRequest {
  command: string
  args?: string[]
  cwd?: string
  env?: Record<string, string>
  name?: string
}

export function parseRequest(value: unknown): LaunchRequest | null {
  if (typeof value !== "object" || value === null)
    return null

  const raw = value as Record<string, unknown>
  const command = typeof raw.command === "string"
    ? raw.command.trim()
    : ""
  if (command === "")
    return null

  const args = Array.isArray(raw.args)
    ? raw.args.filter((item): item is string => typeof item === "string")
    : undefined

  const env: Record<string, string> = {}
  if (typeof raw.env === "object" && raw.env !== null) {
    for (const [key, item] of Object.entries(raw.env)) {
      if (typeof item === "string")
        env[key] = item
    }
  }

  const cwd = typeof raw.cwd === "string"
    ? raw.cwd.trim()
    : ""
  const name = typeof raw.name === "string"
    ? raw.name.trim()
    : ""

  return {
    command,
    args,
    cwd: cwd === ""
      ? undefined
      : cwd,
    env: Object.keys(env).length === 0
      ? undefined
      : env,
    name: name === ""
      ? undefined
      : name,
  }
}
