import type { ContextErrorCode, ExecOptions } from "@iotabox/types"
import { ContextError } from "@iotabox/types"
import { invoke } from "@tauri-apps/api/core"
import { listen } from "@tauri-apps/api/event"

interface ErrorShape {
  code?: ContextErrorCode
  message?: string
  detail?: unknown
}

function toContextError(error: unknown): ContextError {
  if (error instanceof ContextError)
    return error

  const shape = error as ErrorShape | undefined
  if (shape?.code !== undefined)
    return new ContextError(shape.code, shape.message ?? "bridge error", shape.detail)

  return new ContextError("EUNAVAILABLE", String(error ?? "bridge error"))
}

export async function call<T>(command: string, payload?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(command, payload)
  }
  catch (error) {
    throw toContextError(error)
  }
}

export function subscribe<T>(event: string, cb: (payload: T) => void): Promise<() => void> {
  return listen<T>(event, record => cb(record.payload))
}

export function execOptions(opts?: ExecOptions): Record<string, unknown> | undefined {
  if (opts === undefined)
    return undefined

  const payload: Record<string, unknown> = {}
  if (opts.cwd !== undefined)
    payload.cwd = opts.cwd
  if (opts.env !== undefined)
    payload.env = opts.env
  if (opts.timeout !== undefined)
    payload.timeout = opts.timeout
  return payload
}

export function encodeBase64(data: Uint8Array): string {
  let binary = ""
  const step = 0x8000
  for (let index = 0; index < data.length; index += step)
    binary += String.fromCharCode(...data.subarray(index, index + step))
  return btoa(binary)
}

export function decodeBase64(text: string): Uint8Array {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++)
    bytes[index] = binary.charCodeAt(index)
  return bytes
}

export function createId(prefix: string): string {
  const random = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `${prefix}-${random}`
}
