export interface RpcErrorShape {
  code?: string
  message: string
  detail?: unknown
}

export interface RpcPeerOptions {
  call: (method: string, args: unknown[]) => unknown
  notify?: (method: string, args: unknown[]) => void
  onAbort?: (id: number) => void
  onRaw?: (message: unknown) => void
  makeError?: (shape: RpcErrorShape) => Error
  formatError?: (error: unknown) => RpcErrorShape
}

interface Pending {
  resolve: (value: unknown) => void
  reject: (error: Error) => void
}

interface RequestMessage {
  t: "req"
  id: number
  kind: "call" | "fn"
  method?: string
  fn?: number
  args: unknown[]
}

interface ResponseMessage {
  t: "res"
  id: number
  ok: boolean
  value?: unknown
  error?: RpcErrorShape
}

interface NotifyMessage {
  t: "notify"
  method: string
  args: unknown[]
}

interface EventMessage {
  t: "event"
  name: string
  payload?: unknown
}

interface AbortMessage {
  t: "abort"
  id: number
}

type KnownMessage = RequestMessage | ResponseMessage | NotifyMessage | EventMessage | AbortMessage

const FN_MARKER = "__iotaboxFn"
const ABORT_MARKER = "__iotaboxAbort"
const MAX_PAYLOAD_BYTES = 16 * 1024 * 1024

function payloadBytes(value: unknown, seen = new Set<unknown>()): number {
  if (typeof value === "string")
    return value.length * 2
  if (typeof value === "number" || typeof value === "boolean" || value === null || value === undefined)
    return 8
  if (value instanceof Uint8Array)
    return value.byteLength
  if (typeof value !== "object")
    return 16
  if (seen.has(value))
    return 8
  seen.add(value)
  if (Array.isArray(value))
    return value.reduce((sum, item) => sum + payloadBytes(item, seen) + 8, 0)
  let total = 0
  for (const [key, item] of Object.entries(value as Record<string, unknown>))
    total += key.length * 2 + payloadBytes(item, seen) + 8
  return total
}

function assertPayloadSize(value: unknown): void {
  if (payloadBytes(value) > MAX_PAYLOAD_BYTES)
    throw new Error(`rpc payload too large (> ${MAX_PAYLOAD_BYTES} bytes)`)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object")
    return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function normalizeError(error: unknown): RpcErrorShape {
  if (error !== null && typeof error === "object") {
    const shape = error as { code?: unknown, message?: unknown, cause?: unknown, detail?: unknown }
    const message = typeof shape.message === "string"
      ? shape.message
      : String(error)
    const detail = shape.detail ?? shape.cause
    return {
      code: typeof shape.code === "string"
        ? shape.code
        : undefined,
      message,
      detail,
    }
  }
  return {
    message: String(error),
  }
}

function defaultMakeError(shape: RpcErrorShape): Error {
  const error = new Error(shape.message) as Error & { code?: string, detail?: unknown }
  if (shape.code !== undefined)
    error.code = shape.code
  if (shape.detail !== undefined)
    error.detail = shape.detail
  return error
}

function isKnownMessage(value: unknown): value is KnownMessage {
  if (value === null || typeof value !== "object")
    return false
  const type = (value as { t?: unknown }).t
  return type === "req" || type === "res" || type === "notify" || type === "event" || type === "abort"
}

/** 跨 MessagePort 的对称 RPC: 支持方法调用, 回调函数引用与 AbortSignal 标记 */
export class RpcPeer {
  private readonly port: MessagePort
  private readonly options: RpcPeerOptions
  private nextRequest = 1
  private nextFn = 1
  private nextSignal = 1
  private readonly pending = new Map<number, Pending>()
  private readonly localFns = new Map<number, (...args: unknown[]) => unknown>()
  private readonly eventHandlers = new Set<(name: string, payload: unknown) => void>()
  private readonly rawHandlers = new Set<(message: unknown) => void>()
  private readonly outSignals = new Map<number, AbortSignal>()
  private readonly inAbortControllers = new Map<number, AbortController>()
  private readonly abortedIncoming = new Set<number>()
  private disposed = false

  constructor(port: MessagePort, options: RpcPeerOptions) {
    this.port = port
    this.options = options
    this.port.addEventListener("message", this.handleMessage)
    this.port.start()
  }

  private readonly handleMessage = (event: MessageEvent): void => {
    if (this.disposed)
      return
    const data: unknown = event.data
    if (!isKnownMessage(data)) {
      this.rawHandlers.forEach(handler => handler(data))
      return
    }
    switch (data.t) {
      case "req":
        void this.handleRequest(data)
        break
      case "res":
        this.handleResponse(data)
        break
      case "notify":
        this.handleNotify(data)
        break
      case "event": {
        const payload = this.decode(data.payload)
        this.eventHandlers.forEach(handler => handler(data.name, payload))
        break
      }
      case "abort":
        this.handleAbort(data.id)
        break
    }
  }

  private async handleRequest(message: RequestMessage): Promise<void> {
    if (typeof message.id !== "number") {
      this.send({
        t: "res",
        id: -1,
        ok: false,
        error: { message: "invalid rpc request" },
      } satisfies ResponseMessage)
      return
    }
    const args = this.decode(Array.isArray(message.args)
      ? message.args
      : []) as unknown[]
    try {
      const value = message.kind === "call"
        ? await this.options.call(typeof message.method === "string"
            ? message.method
            : "", args)
        : await this.invokeLocalFn(typeof message.fn === "number"
            ? message.fn
            : 0, args)
      this.send({
        t: "res",
        id: message.id,
        ok: true,
        value: this.encode(value),
      } satisfies ResponseMessage)
    }
    catch (error) {
      const format = this.options.formatError ?? normalizeError
      this.send({
        t: "res",
        id: message.id,
        ok: false,
        error: format(error),
      } satisfies ResponseMessage)
    }
  }

  private async invokeLocalFn(fn: number, args: unknown[]): Promise<unknown> {
    const target = this.localFns.get(fn)
    if (target === undefined)
      throw new Error(`remote function ${fn} is missing`)
    return target(...args)
  }

  private handleResponse(message: ResponseMessage): void {
    const pending = this.pending.get(message.id)
    if (pending === undefined)
      return
    this.pending.delete(message.id)
    if (message.ok) {
      pending.resolve(this.decode(message.value))
      return
    }
    const makeError = this.options.makeError ?? defaultMakeError
    pending.reject(makeError(message.error ?? { message: "rpc error" }))
  }

  private handleNotify(message: NotifyMessage): void {
    const args = this.decode(message.args) as unknown[]
    try {
      const result = this.options.notify?.(message.method, args)
      void Promise.resolve(result).catch(() => undefined)
    }
    catch {
      // 通知类调用忽略错误
    }
  }

  private handleAbort(id: number): void {
    this.abortedIncoming.add(id)
    const controller = this.inAbortControllers.get(id)
    controller?.abort()
    this.options.onAbort?.(id)
  }

  private send(message: unknown, transfer?: Transferable[]): void {
    if (this.disposed)
      return
    this.port.postMessage(message, transfer ?? [])
  }

  sendRaw(message: unknown, transfer?: Transferable[]): void {
    this.send(message, transfer)
  }

  onRaw(handler: (message: unknown) => void): () => void {
    this.rawHandlers.add(handler)
    return () => {
      this.rawHandlers.delete(handler)
    }
  }

  onEvent(handler: (name: string, payload: unknown) => void): () => void {
    this.eventHandlers.add(handler)
    return () => {
      this.eventHandlers.delete(handler)
    }
  }

  sendEvent(name: string, payload?: unknown): void {
    try {
      const encoded = this.encode(payload)
      assertPayloadSize(encoded)
      this.send({
        t: "event",
        name,
        payload: encoded,
      } satisfies EventMessage)
    }
    catch {
      // 过大或不可编码的事件直接丢弃
    }
  }

  call(method: string, args: unknown[] = []): Promise<unknown> {
    try {
      const encoded = this.encode(args) as unknown[]
      assertPayloadSize(encoded)
      return this.request({
        t: "req",
        id: this.nextRequest++,
        kind: "call",
        method,
        args: encoded,
      })
    }
    catch (error) {
      return Promise.reject(error instanceof Error
        ? error
        : new Error(String(error)))
    }
  }

  notify(method: string, args: unknown[] = []): void {
    try {
      const encoded = this.encode(args) as unknown[]
      assertPayloadSize(encoded)
      this.send({
        t: "notify",
        method,
        args: encoded,
      } satisfies NotifyMessage)
    }
    catch {
      // 通知类调用忽略错误
    }
  }

  invokeRemoteFn(fn: number, args: unknown[]): Promise<unknown> {
    try {
      const encoded = this.encode(args) as unknown[]
      assertPayloadSize(encoded)
      return this.request({
        t: "req",
        id: this.nextRequest++,
        kind: "fn",
        fn,
        args: encoded,
      })
    }
    catch (error) {
      return Promise.reject(error instanceof Error
        ? error
        : new Error(String(error)))
    }
  }

  private request(message: RequestMessage): Promise<unknown> {
    if (this.disposed)
      return Promise.reject(new Error("sandbox peer disposed"))
    return new Promise<unknown>((resolve, reject) => {
      this.pending.set(message.id, {
        resolve,
        reject,
      })
      try {
        this.send(message)
      }
      catch (error) {
        this.pending.delete(message.id)
        reject(error instanceof Error
          ? error
          : new Error(String(error)))
      }
    })
  }

  private signalFor(signal: AbortSignal): { [ABORT_MARKER]: number } {
    const id = this.nextSignal++
    this.outSignals.set(id, signal)
    if (signal.aborted) {
      this.send({ t: "abort", id } satisfies AbortMessage)
    }
    else {
      signal.addEventListener("abort", () => {
        this.send({ t: "abort", id } satisfies AbortMessage)
      }, { once: true })
    }
    return { [ABORT_MARKER]: id }
  }

  private decodeSignal(id: number): AbortSignal {
    let controller = this.inAbortControllers.get(id)
    if (controller === undefined) {
      controller = new AbortController()
      this.inAbortControllers.set(id, controller)
    }
    if (this.abortedIncoming.has(id))
      controller.abort()
    return controller.signal
  }

  private encode(value: unknown): unknown {
    if (typeof value === "function") {
      const id = this.nextFn++
      this.localFns.set(id, value as (...args: unknown[]) => unknown)
      return { [FN_MARKER]: id }
    }
    if (value instanceof AbortSignal)
      return this.signalFor(value)
    if (Array.isArray(value))
      return value.map(item => this.encode(item))
    if (isPlainObject(value)) {
      const out: Record<string, unknown> = {}
      for (const [key, item] of Object.entries(value))
        out[key] = this.encode(item)
      return out
    }
    return value
  }

  private decode(value: unknown): unknown {
    if (Array.isArray(value))
      return value.map(item => this.decode(item))
    if (isPlainObject(value)) {
      if (typeof value[FN_MARKER] === "number") {
        const id = value[FN_MARKER] as number
        return (...args: unknown[]) => this.invokeRemoteFn(id, args)
      }
      if (typeof value[ABORT_MARKER] === "number")
        return this.decodeSignal(value[ABORT_MARKER] as number)
      const out: Record<string, unknown> = {}
      for (const [key, item] of Object.entries(value))
        out[key] = this.decode(item)
      return out
    }
    return value
  }

  dispose(): void {
    if (this.disposed)
      return
    this.disposed = true
    this.port.removeEventListener("message", this.handleMessage)
    this.port.close()
    const error = new Error("sandbox peer disposed")
    for (const pending of this.pending.values())
      pending.reject(error)
    this.pending.clear()
    this.localFns.clear()
    this.eventHandlers.clear()
    this.rawHandlers.clear()
    this.outSignals.clear()
    this.inAbortControllers.clear()
    this.abortedIncoming.clear()
  }
}
