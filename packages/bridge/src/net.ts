// 超过 300 行: net 命名空间同时承载 HTTP 与 WebSocket, 拆分将超过 bridge 目录文件上限.
import type { ContextErrorCode, HttpRequestInit, HttpResponse, WsCloseInfo, WsConnection, WsConnectOptions } from "@iotabox/types"
import type { BridgeNet } from "./types"
import { ContextError } from "@iotabox/types"
import { Channel } from "@tauri-apps/api/core"
import { call, createId, decodeBase64, encodeBase64 } from "./client"

interface HttpResponseMeta {
  status: number
  statusText: string
  headers: Record<string, string>
  url: string
}

type HttpFrame
  = | { type: "chunk", data: string }
    | { type: "end" }
    | { type: "error", code: ContextErrorCode, message: string }

interface WsConnectResultPayload {
  id: string
  protocol: string | null
}

type WsFrame
  = | { type: "message", kind: "text" | "binary", data: string }
    | { type: "close", info: WsCloseInfo }

const WS_OPTION_KEYS = [
  "headers",
  "subprotocols",
  "timeoutMs",
  "maxMessageBytes",
  "rejectUnauthorized",
  "pingIntervalMs",
] as const

interface HttpBody {
  channel: Channel<HttpFrame>
  stream: ReadableStream<Uint8Array>
  close: () => void
  fail: (error: ContextError) => void
}

function requestPayload(init?: HttpRequestInit): Record<string, unknown> | undefined {
  if (init === undefined)
    return undefined

  const payload: Record<string, unknown> = {}
  if (init.method !== undefined)
    payload.method = init.method
  if (init.headers !== undefined)
    payload.headers = init.headers
  if (init.body !== undefined) {
    const bytes = typeof init.body === "string"
      ? new TextEncoder().encode(init.body)
      : init.body
    payload.body = encodeBase64(bytes)
  }
  if (init.timeoutMs !== undefined)
    payload.timeoutMs = init.timeoutMs
  if (init.maxBytes !== undefined)
    payload.maxBytes = init.maxBytes
  if (init.redirect !== undefined)
    payload.redirect = init.redirect
  if (init.rejectUnauthorized !== undefined)
    payload.rejectUnauthorized = init.rejectUnauthorized
  return payload
}

function createHttpBody(onSettled: () => void): HttpBody {
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined
  const pending: Uint8Array[] = []
  let ended = false
  let failure: ContextError | undefined
  let settled = false

  const settle = (): void => {
    if (settled)
      return
    settled = true
    onSettled()
  }

  const stream = new ReadableStream<Uint8Array>({
    start(target) {
      controller = target
      for (const chunk of pending.splice(0))
        target.enqueue(chunk)
      if (failure !== undefined) {
        target.error(failure)
        controller = undefined
      }
      else if (ended) {
        target.close()
        controller = undefined
      }
    },
    cancel() {
      controller = undefined
      ended = true
      settle()
    },
  })

  const channel = new Channel<HttpFrame>((frame) => {
    if (ended || failure !== undefined)
      return
    if (frame.type === "chunk") {
      const bytes = decodeBase64(frame.data)
      if (controller !== undefined)
        controller.enqueue(bytes)
      else
        pending.push(bytes)
      return
    }
    if (frame.type === "end") {
      ended = true
      settle()
      if (controller !== undefined) {
        controller.close()
        controller = undefined
      }
      return
    }
    failure = new ContextError(frame.code, frame.message)
    settle()
    if (controller !== undefined) {
      controller.error(failure)
      controller = undefined
    }
  })

  const close = (): void => {
    if (ended || failure !== undefined)
      return
    ended = true
    settle()
    if (controller !== undefined) {
      controller.close()
      controller = undefined
    }
  }

  const fail = (error: ContextError): void => {
    if (ended || failure !== undefined)
      return
    failure = error
    settle()
    if (controller !== undefined) {
      controller.error(error)
      controller = undefined
    }
  }

  return { channel, stream, close, fail }
}

async function readAll(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const reader = stream.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done)
        break
      chunks.push(value)
      total += value.length
    }
  }
  finally {
    reader.releaseLock()
  }

  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  return bytes
}

async function httpFetch(url: string, init: HttpRequestInit | undefined, owner: string): Promise<HttpResponse> {
  const signal = init?.signal
  if (signal?.aborted)
    throw new ContextError("EABORTED", "http request aborted")

  const id = createId("http")
  let cleanup: () => void = () => undefined
  const body = createHttpBody(() => cleanup())
  const onAbort = (): void => {
    body.fail(new ContextError("EABORTED", "http request aborted"))
    void call("http_cancel", { id }).catch(() => undefined)
  }
  cleanup = () => {
    signal?.removeEventListener("abort", onAbort)
  }
  signal?.addEventListener("abort", onAbort, { once: true })

  let meta: HttpResponseMeta
  try {
    meta = await call<HttpResponseMeta>("http_request", {
      id,
      owner,
      url,
      init: requestPayload(init),
      onEvent: body.channel,
    })
  }
  catch (error) {
    cleanup()
    throw error
  }

  return {
    status: meta.status,
    statusText: meta.statusText,
    headers: meta.headers,
    url: meta.url,
    body: body.stream,
    arrayBuffer: () => readAll(body.stream),
    text: async () => new TextDecoder().decode(await readAll(body.stream)),
    json: async <T = unknown>() => JSON.parse(new TextDecoder().decode(await readAll(body.stream))) as T,
    cancel: async () => {
      await call("http_cancel", { id }).catch(() => undefined)
      body.close()
      cleanup()
    },
  }
}

function wsOptionsPayload(opts?: WsConnectOptions): Record<string, unknown> | undefined {
  if (opts === undefined)
    return undefined

  const payload: Record<string, unknown> = {}
  for (const key of WS_OPTION_KEYS) {
    if (opts[key] !== undefined)
      payload[key] = opts[key]
  }
  return payload
}

async function wsConnect(url: string, opts: WsConnectOptions | undefined, owner: string): Promise<WsConnection> {
  const id = createId("ws")
  let closedInfo: WsCloseInfo | undefined
  let resolveClosed: (info: WsCloseInfo) => void = () => undefined
  const closed = new Promise<WsCloseInfo>((resolve) => {
    resolveClosed = resolve
  })
  const onMessage = opts?.onMessage
  const onClose = opts?.onClose

  const channel = new Channel<WsFrame>((frame) => {
    if (frame.type === "message") {
      if (onMessage === undefined)
        return
      if (frame.kind === "text") {
        onMessage({ type: "text", data: frame.data })
      }
      else {
        onMessage({
          type: "binary",
          data: decodeBase64(frame.data),
        })
      }
      return
    }
    if (closedInfo !== undefined)
      return
    closedInfo = frame.info
    resolveClosed(frame.info)
    onClose?.(frame.info)
  })

  const result = await call<WsConnectResultPayload>("ws_connect", {
    id,
    owner,
    url,
    opts: wsOptionsPayload(opts),
    onEvent: channel,
  })

  return {
    id: result.id,
    url,
    protocol: result.protocol,
    send: async (message) => {
      if (typeof message === "string") {
        await call("ws_send", { id, kind: "text", data: message })
        return
      }
      await call("ws_send", {
        id,
        kind: "binary",
        data: encodeBase64(message),
      })
    },
    close: (code, reason) => call("ws_close", { id, code, reason }),
    closed,
  }
}

export function createNet(): BridgeNet {
  return {
    httpFetch,
    wsConnect,
    cancelOwner: async (owner) => {
      await Promise.all([
        call("http_cancel_owner", { owner }).catch(() => undefined),
        call("ws_close_owner", { owner }).catch(() => undefined),
      ])
    },
  }
}
