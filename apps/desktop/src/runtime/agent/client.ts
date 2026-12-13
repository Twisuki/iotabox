import type { AgentSpawnOptions } from "@iotabox/bridge"
import type { RpcRecord, UiRequest } from "./protocol"
import { createBridge } from "@iotabox/bridge"
import { ContextError } from "@iotabox/types"
import { isResponse, isUiRequest } from "./protocol"

const bridge = createBridge()

const COMMAND_TIMEOUT_MS = 30000

interface PendingCommand {
  resolve: (value: unknown) => void
  reject: (error: unknown) => void
  timer: number
}

export interface AgentClientHandlers {
  onRecord: (record: RpcRecord) => void
  onUiRequest: (request: UiRequest) => void
  onExit: (payload: { code: number, stderrTail: string[] }) => void
  onStderr?: (line: string) => void
}

/** 一条会话对应的 pi RPC 连接 */
export class AgentClient {
  readonly id: string
  private readonly handlers: AgentClientHandlers
  private readonly pending = new Map<string, PendingCommand>()
  private readonly unlisten: Array<() => void> = []
  private sequence = 0
  private closed = false

  private constructor(id: string, handlers: AgentClientHandlers) {
    this.id = id
    this.handlers = handlers
  }

  static async start(opts: AgentSpawnOptions, handlers: AgentClientHandlers): Promise<AgentClient> {
    const client = new AgentClient(opts.id, handlers)
    await client.listen()

    try {
      await bridge.agent.spawn(opts)
    }
    catch (error) {
      client.shutdown(new ContextError("EUNAVAILABLE", "拉起失败"))
      throw error
    }

    return client
  }

  /** 接管仍在运行的进程 (例如 webview 重载后), 返回 null 表示没有可接管的进程 */
  static async attach(id: string, handlers: AgentClientHandlers): Promise<AgentClient | null> {
    if (!await bridge.agent.alive(id).catch(() => false))
      return null

    const client = new AgentClient(id, handlers)
    await client.listen()
    return client
  }

  private async listen(): Promise<void> {
    const handlers = this.handlers

    this.unlisten.push(await bridge.agent.onLine(({ id, line }) => {
      if (id === this.id)
        this.receive(line)
    }))
    this.unlisten.push(await bridge.agent.onStderr(({ id, line }) => {
      if (id === this.id)
        handlers.onStderr?.(line)
    }))
    this.unlisten.push(await bridge.agent.onExit((payload) => {
      if (payload.id !== this.id)
        return
      this.shutdown(new ContextError("EUNAVAILABLE", `pi 进程退出 (code ${payload.code})`))
      handlers.onExit({ code: payload.code, stderrTail: payload.stderrTail })
    }))
  }

  get alive(): boolean {
    return !this.closed
  }

  command<T>(type: string, payload: Record<string, unknown> = {}, timeout = COMMAND_TIMEOUT_MS): Promise<T> {
    if (this.closed)
      return Promise.reject(new ContextError("ENOENT", `会话已结束: ${this.id}`))

    this.sequence += 1
    const id = `cmd-${this.sequence}`

    return new Promise<T>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.pending.delete(id)
        reject(new ContextError("ETIMEDOUT", `agent 命令超时: ${type}`))
      }, timeout)

      this.pending.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
        timer,
      })

      void bridge.agent.send(this.id, JSON.stringify({ id, type, ...payload })).catch((error: unknown) => {
        const entry = this.pending.get(id)
        if (entry === undefined)
          return
        window.clearTimeout(entry.timer)
        this.pending.delete(id)
        reject(error)
      })
    })
  }

  answer(requestId: string, body: Record<string, unknown>): void {
    if (this.closed)
      return
    void bridge.agent
      .send(this.id, JSON.stringify({ type: "extension_ui_response", id: requestId, ...body }))
      .catch(() => undefined)
  }

  async dispose(): Promise<void> {
    this.shutdown(new ContextError("EABORTED", "会话关闭"))
    await bridge.agent.kill(this.id).catch(() => undefined)
  }

  private shutdown(error: ContextError): void {
    if (this.closed)
      return

    this.closed = true
    for (const [id, entry] of this.pending) {
      window.clearTimeout(entry.timer)
      entry.reject(error)
      this.pending.delete(id)
    }
    for (const off of this.unlisten)
      off()
  }

  private receive(line: string): void {
    let record: RpcRecord

    try {
      record = JSON.parse(line) as RpcRecord
    }
    catch {
      this.handlers.onRecord({ type: "malformed", line })
      return
    }

    if (isResponse(record)) {
      this.settle(record)
      return
    }

    if (isUiRequest(record)) {
      this.handlers.onUiRequest(record)
      return
    }

    this.handlers.onRecord(record)
  }

  private settle(record: RpcRecord): void {
    if (!isResponse(record) || record.id === undefined)
      return

    const entry = this.pending.get(record.id)
    if (entry === undefined)
      return

    window.clearTimeout(entry.timer)
    this.pending.delete(record.id)

    if (record.success)
      entry.resolve(record.data ?? null)
    else
      entry.reject(new ContextError("EREMOTE", record.error ?? `${record.command} 失败`))
  }
}
