export function parseEnv(text: string): Record<string, string> {
  const env: Record<string, string> = {}

  for (const line of text.split("\n")) {
    const value = line.trim()
    if (value === "")
      continue

    const index = value.indexOf("=")
    if (index <= 0)
      continue

    env[value.slice(0, index).trim()] = value.slice(index + 1)
  }

  return env
}
