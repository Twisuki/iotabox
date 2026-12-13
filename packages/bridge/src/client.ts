import type { ContextErrorCode, ExecOptions } from "@iotabox/types"
import { ContextError } from "@iotabox/types"
import { invoke } from "@tauri-apps/api/core"
import { listen } from "@tauri-apps/api/event"

interface ErrorShape {
  code?: ContextErrorCode
  message?: string
  detail?: unknown
}

interface SpawnPayload {
  pid: number
}

const EXIT_POLL_MS = 300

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

export async function waitForExit(pid: number): Promise<number> {
  for (;;) {
    const code = await call<number | null>("process_exit_code", { pid })
    if (code !== null)
      return code
    await new Promise<void>(resolve => setTimeout(resolve, EXIT_POLL_MS))
  }
}

export type { SpawnPayload }
