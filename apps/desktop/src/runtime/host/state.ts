import { createBridge } from "@iotabox/bridge"

export const bridge = createBridge()

export const hostPaths = {
  root: "",
  builtinPlugins: "",
  data: "",
  plugins: "",
  logs: "",
  temp: "",
}

export function messageOf(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error)
}

let sequence = 0

export function nextId(prefix: string): string {
  sequence += 1
  return `${prefix}-${sequence}`
}

let hostVersion = "0.0.0"

export function getHostVersion(): string {
  return hostVersion
}

export function setHostVersion(version: string): void {
  hostVersion = version
}
