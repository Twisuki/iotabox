import type { ExecOptions, ExecResult, ProcessExit, SpawnHandle, SpawnOptions } from "@iotabox/types"
import type { BridgeProcess } from "./types"
import { ContextError } from "@iotabox/types"
import { Channel } from "@tauri-apps/api/core"
import { call, execOptions } from "./client"

interface SpawnPayload {
  id: string
  pid: number
}

interface ChunkPayload {
  data: string
}

interface ExitPayload {
  code: number | null
  signal: string | null
  reason: ProcessExit["reason"]
  stderrTail: string[]
}

const SPAWN_OPTION_KEYS = [
  "cwd",
  "env",
  "clearEnv",
  "stdin",
  "stdout",
  "stderr",
  "mergeStderr",
  "stderrTail",
  "scope",
] as const

function encodeBase64(data: Uint8Array): string {
  let binary = ""
  const step = 0x8000
  for (let index = 0; index < data.length; index += step)
    binary += String.fromCharCode(...data.subarray(index, index + step))
  return btoa(binary)
}

function decodeBase64(text: string): Uint8Array {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index++)
    bytes[index] = binary.charCodeAt(index)
  return bytes
}

function spawnOptionsPayload(opts?: SpawnOptions): Record<string, unknown> | undefined {
  if (opts === undefined)
    return undefined

  const payload: Record<string, unknown> = {}
  for (const key of SPAWN_OPTION_KEYS) {
    if (opts[key] !== undefined)
      payload[key] = opts[key]
  }
  return payload
}

function createByteStream(): { channel: Channel<ChunkPayload>, stream: ReadableStream<Uint8Array> } {
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined
  let canceled = false
  const pending: Uint8Array[] = []

  const channel = new Channel<ChunkPayload>((message) => {
    if (canceled)
      return
    const bytes = decodeBase64(message.data)
    if (controller === undefined) {
      pending.push(bytes)
      return
    }
    controller.enqueue(bytes)
  })

  const stream = new ReadableStream<Uint8Array>({
    start(target) {
      controller = target
      for (const chunk of pending.splice(0))
        target.enqueue(chunk)
    },
    cancel() {
      canceled = true
    },
  })

  return { channel, stream }
}

function createStdin(id: string): WritableStream<Uint8Array> {
  return new WritableStream<Uint8Array>({
    write: chunk => call("process_write", {
      id,
      data: encodeBase64(chunk),
    }),
    close: () => call("process_close_stdin", { id }),
    abort: () => {
      void call("process_close_stdin", { id }).catch(() => undefined)
    },
  })
}

function execId(): string {
  const random = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`
  return `exec-${random}`
}

async function exec(command: string, args?: string[], opts?: ExecOptions): Promise<ExecResult> {
  const id = execId()
  const onAbort = (): void => {
    void call("process_exec_cancel", { id }).catch(() => undefined)
  }
  if (opts?.signal?.aborted)
    throw new ContextError("EABORTED", "process exec aborted")
  opts?.signal?.addEventListener("abort", onAbort, { once: true })

  try {
    return await call("process_exec", {
      id,
      command,
      args,
      opts: execOptions(opts),
    })
  }
  finally {
    opts?.signal?.removeEventListener("abort", onAbort)
  }
}

async function spawn(
  command: string,
  args: string[] | undefined,
  opts: SpawnOptions | undefined,
  owner: string,
): Promise<SpawnHandle> {
  const stdout = opts?.stdout === true
    ? createByteStream()
    : undefined
  const stderr = opts?.stderr === true && opts.mergeStderr !== true
    ? createByteStream()
    : undefined

  let exitInfo: ProcessExit | undefined
  let resolveExit: (exit: ProcessExit) => void = () => undefined
  const exit = new Promise<ProcessExit>((resolve) => {
    resolveExit = resolve
  })
  const listeners = new Set<(value: ProcessExit) => void>()
  const finish = (payload: ExitPayload): void => {
    if (exitInfo !== undefined)
      return
    const info: ProcessExit = {
      code: payload.code,
      signal: payload.signal,
      reason: payload.reason,
      stderrTail: payload.stderrTail ?? [],
    }
    exitInfo = info
    resolveExit(info)
    for (const cb of [...listeners])
      cb(info)
    listeners.clear()
  }
  const exitChannel = new Channel<ExitPayload>(finish)

  const request: Record<string, unknown> = {
    command,
    args,
    owner,
    opts: spawnOptionsPayload(opts),
    onStdout: stdout?.channel ?? new Channel<ChunkPayload>(),
    onStderr: stderr?.channel ?? new Channel<ChunkPayload>(),
    onExit: exitChannel,
  }

  const { id, pid } = await call<SpawnPayload>("process_spawn", request)

  const handle: SpawnHandle = {
    id,
    pid,
    stdin: opts?.stdin === true
      ? createStdin(id)
      : null,
    stdout: stdout?.stream ?? null,
    stderr: stderr?.stream ?? null,
    exit,
    kill: async (signal) => {
      await call("process_kill", { id, signal })
    },
    alive: () => call<boolean>("process_alive", { id }),
    onExit: (cb) => {
      if (exitInfo !== undefined) {
        queueMicrotask(() => cb(exitInfo as ProcessExit))
        return () => undefined
      }
      listeners.add(cb)
      return () => {
        listeners.delete(cb)
      }
    },
  }
  return handle
}

export function createProcess(): BridgeProcess {
  return {
    exec,
    spawn,
    which: command => call("process_which", { command }),
    open: target => call("process_open", { target }),
    stopOwner: owner => call("process_stop_owner", { owner }),
  }
}
