export interface ExecOptions {
  cwd?: string
  env?: Record<string, string>
  timeout?: number
  signal?: AbortSignal
}

export interface ExecResult {
  code: number
  stdout: string
  stderr: string
}

export interface SpawnHandle {
  pid: number
  stdout: ReadableStream<Uint8Array> | null
  stderr: ReadableStream<Uint8Array> | null
  exited: Promise<number>
  kill: (signal?: string) => Promise<void>
}

export interface ProcessApi {
  exec: (command: string, args?: string[], opts?: ExecOptions) => Promise<ExecResult>
  spawn: (command: string, args?: string[], opts?: ExecOptions) => Promise<SpawnHandle>
  which: (command: string) => Promise<string | null>
  open: (target: string) => Promise<void>
}
