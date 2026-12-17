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

export interface SpawnOptions {
  cwd?: string
  env?: Record<string, string>
  /** true 时不继承宿主环境变量, 只用 env */
  clearEnv?: boolean
  /** 开 stdin 管道, 默认 false */
  stdin?: boolean
  /** 捕获 stdout 流, 默认 false */
  stdout?: boolean
  /** 捕获 stderr 流, 默认 false */
  stderr?: boolean
  /** 合并 stderr 到 stdout, 默认 false; 开启后 stderr 为 null */
  mergeStderr?: boolean
  /** 退出时保留的 stderr 尾部行数, 默认 20; 仅在捕获 stderr 或合并时生效 */
  stderrTail?: number
  /** instance: 实例终止时结束 (默认); host: 只随宿主退出结束 */
  scope?: "instance" | "host"
}

export interface ProcessExit {
  code: number | null
  signal: string | null
  reason: "exit" | "killed" | "instance-stopped" | "host-quit"
  stderrTail: string[]
}

export interface SpawnHandle {
  /** 宿主分配的进程 id, 全局唯一 */
  id: string
  pid: number
  stdin: WritableStream<Uint8Array> | null
  stdout: ReadableStream<Uint8Array> | null
  stderr: ReadableStream<Uint8Array> | null
  /** 进程退出时 resolve, 不会 reject */
  exit: Promise<ProcessExit>
  kill: (signal?: "SIGTERM" | "SIGINT" | "SIGKILL") => Promise<void>
  alive: () => Promise<boolean>
  /** 注册退出回调; 早于注册的退出会立即补发, 返回取消函数 */
  onExit: (cb: (exit: ProcessExit) => void) => () => void
}

export interface ProcessApi {
  exec: (command: string, args?: string[], opts?: ExecOptions) => Promise<ExecResult>
  spawn: (command: string, args?: string[], opts?: SpawnOptions) => Promise<SpawnHandle>
  which: (command: string) => Promise<string | null>
  open: (target: string) => Promise<void>
}
