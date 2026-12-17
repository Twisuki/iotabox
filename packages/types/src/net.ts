export interface HttpRequestInit {
  method?: string
  headers?: Record<string, string>
  /** 请求体, string 按 UTF-8 编码; 上限 64 MiB */
  body?: string | Uint8Array
  /** 等待响应头的超时, 默认 30000; 0 表示不限制 */
  timeoutMs?: number
  /** 取消整个请求, 含读取响应体阶段 */
  signal?: AbortSignal
  /** 响应体最大字节数, 默认 32 MiB, 上限 64 MiB */
  maxBytes?: number
  /** 重定向策略, 默认 "follow", 最多 5 跳 */
  redirect?: "follow" | "manual" | "error"
  /** 是否校验 TLS 证书, 默认 true */
  rejectUnauthorized?: boolean
}

export interface HttpResponse {
  status: number
  statusText: string
  /** 响应头, 键统一小写 */
  headers: Record<string, string>
  /** 跟随重定向后的最终 URL */
  url: string
  /** 响应体字节流, 只能消费一次 */
  body: ReadableStream<Uint8Array>
  arrayBuffer: () => Promise<Uint8Array>
  text: () => Promise<string>
  json: <T = unknown>() => Promise<T>
  /** 中止底层请求并释放连接 */
  cancel: () => Promise<void>
}

export interface HttpApi {
  fetch: (url: string, init?: HttpRequestInit) => Promise<HttpResponse>
}

export type WsMessage
  = | { type: "text", data: string }
    | { type: "binary", data: Uint8Array }

export interface WsCloseInfo {
  code: number | null
  reason: string
  by: "local" | "remote" | "error" | "instance-stopped" | "host-quit"
  error?: { code: string, message: string }
}

export interface WsConnectOptions {
  headers?: Record<string, string>
  subprotocols?: string[]
  timeoutMs?: number
  maxMessageBytes?: number
  rejectUnauthorized?: boolean
  pingIntervalMs?: number
  onMessage?: (message: WsMessage) => void
  onClose?: (info: WsCloseInfo) => void
}

export interface WsConnection {
  readonly id: string
  readonly url: string
  readonly protocol: string | null
  send: (message: string | Uint8Array) => Promise<void>
  close: (code?: number, reason?: string) => Promise<void>
  closed: Promise<WsCloseInfo>
}

export interface WsApi {
  connect: (url: string, opts?: WsConnectOptions) => Promise<WsConnection>
}

export interface NetApi {
  http: HttpApi
  ws: WsApi
}
