import type { AgentEvent, AgentSessionHandle, AlertOptions, Context, EndpointHandler, HttpRequestInit, NotifyOptions, ProcessExit, SpawnOptions, TaskOptions, WsCloseInfo, WsConnectOptions } from "@iotabox/types"
import type { RpcPeer } from "./rpc"
import { ContextError } from "@iotabox/types"

type Handler = (args: unknown[]) => unknown

interface HandleRecord {
  kind: string
  target: object
  allowed: string[]
}

export interface HostBridge {
  attachPeer: (peer: RpcPeer) => void
  dispatch: (method: string, args: unknown[]) => unknown
  notify: (method: string, args: unknown[]) => void
  dispose: () => void
}

const FS_METHODS = [
  "readText",
  "writeText",
  "readBytes",
  "writeBytes",
  "list",
  "stat",
  "mkdir",
  "remove",
  "rename",
  "copy",
] as const

const INSTANCES_METHODS = [
  "start",
  "stop",
  "stopForce",
  "reactivate",
] as const

const REGISTRY_METHODS = [
  "selfPlugin",
  "query",
  "plugins",
] as const

const HOST_METHODS = [
  "plugins",
  "info",
  "setEnabled",
  "rescan",
  "openPath",
  "restart",
  "settings",
  "patchSettings",
  "quit",
] as const

const UI_METHODS = [
  "setTitle",
  "setBadge",
  "focus",
  "close",
] as const

const SELF_METHODS = [
  "stop",
  "abort",
] as const

const PROCESS_BASIC_METHODS = [
  "exec",
  "which",
  "open",
] as const

const LOG_METHODS = [
  "debug",
  "info",
  "warn",
  "error",
] as const

const STORE_NAMESPACES = [
  "instance",
  "plugin",
  "global",
] as const

const STORE_METHODS = [
  "get",
  "set",
  "delete",
  "keys",
] as const

function methodOf(target: object, name: string): (...args: unknown[]) => unknown {
  const value = (target as Record<string, unknown>)[name]
  if (typeof value !== "function")
    throw new ContextError("ENOENT", `方法不存在: ${name}`)
  return (...args: unknown[]) => (value as (...args: unknown[]) => unknown).apply(target, args)
}

function bindNamespace(handlers: Map<string, Handler>, prefix: string, target: object, names: readonly string[]): void {
  for (const name of names) {
    const fn = methodOf(target, name)
    handlers.set(`${prefix}.${name}`, args => fn(...args))
  }
}

/** 把宿主侧真实 Context 暴露为沙箱 RPC 派发表, 能力校验沿用 Context 内部的 guard */
export function createHostBridge(context: Context): HostBridge {
  const handlers = new Map<string, Handler>()
  const handles = new Map<number, HandleRecord>()
  const disposers = new Map<number, () => void>()
  const outStreams = new Map<number, { source: ReadableStream<Uint8Array>, reader: ReadableStreamDefaultReader<Uint8Array> | null }>()
  const inStreams = new Map<number, { target: WritableStream<Uint8Array>, writer: WritableStreamDefaultWriter<Uint8Array> | null }>()
  let nextHandle = 1
  let peer: RpcPeer | null = null

  const sendHandleEvent = (handleId: number, event: string, payload: unknown): void => {
    peer?.sendEvent("handle.event", {
      handleId,
      event,
      payload,
    })
  }

  const registerOutStream = (source: ReadableStream<Uint8Array> | null): number | null => {
    if (source === null)
      return null
    const id = nextHandle++
    outStreams.set(id, {
      source,
      reader: null,
    })
    return id
  }

  const registerInStream = (target: WritableStream<Uint8Array> | null): number | null => {
    if (target === null)
      return null
    const id = nextHandle++
    inStreams.set(id, {
      target,
      writer: null,
    })
    return id
  }

  const registerHandle = (kind: string, target: object, allowed: string[]): number => {
    const id = nextHandle++
    handles.set(id, {
      kind,
      target,
      allowed,
    })
    return id
  }

  const registerDispose = (dispose: () => void): number => {
    const id = nextHandle++
    disposers.set(id, dispose)
    return id
  }

  bindNamespace(handlers, "log", context.log, LOG_METHODS)
  bindNamespace(handlers, "fs", context.fs, FS_METHODS)
  bindNamespace(handlers, "instances", context.instances, INSTANCES_METHODS)
  bindNamespace(handlers, "registry", context.registry, REGISTRY_METHODS)
  bindNamespace(handlers, "host", context.host, HOST_METHODS)
  bindNamespace(handlers, "ui", context.ui, UI_METHODS)
  bindNamespace(handlers, "self", context.self, SELF_METHODS)
  bindNamespace(handlers, "process", context.process, PROCESS_BASIC_METHODS)
  bindNamespace(handlers, "endpoints", context.endpoints, ["invoke", "list"])

  handlers.set("ui.guard", args => context.ui.guard(args[0] as () => boolean | Promise<boolean>)
    .then(dispose => ({
      handleId: registerDispose(dispose),
    })))

  handlers.set("endpoints.expose", (args) => {
    const dispose = context.endpoints.expose(args[0] as string, args[1] as EndpointHandler)
    return {
      handleId: registerDispose(dispose),
    }
  })

  for (const namespace of STORE_NAMESPACES) {
    const store = context.store[namespace]
    bindNamespace(handlers, `store.${namespace}`, store, STORE_METHODS)
    handlers.set(`store.${namespace}.watch`, (args) => {
      const dispose = store.watch(args[0] as string, args[1] as (value: unknown) => void)
      return {
        handleId: registerDispose(dispose),
      }
    })
  }

  handlers.set("task.create", args => context.task.create(args[0] as TaskOptions)
    .then(handle => ({
      id: handle.id,
      handleId: registerHandle("task", handle as unknown as object, [
        "setTitle",
        "setDetail",
        "setProgress",
        "finish",
        "fail",
        "remove",
      ]),
    })))

  handlers.set("toast", async (args) => {
    const text = args[0]
    if (typeof text !== "string")
      throw new ContextError("EINVAL", "toast expects a single string")
    await context.toast(text)
    return null
  })

  handlers.set("notify", args => context.notify(args[0] as NotifyOptions)
    .then(handle => ({
      id: handle.id,
      handleId: registerHandle("notify", handle as unknown as object, ["dismiss"]),
    })))

  handlers.set("alert", args => context.alert(args[0] as AlertOptions))

  handlers.set("process.spawn", async (args) => {
    const [command, argv, opts] = args as [string, string[] | undefined, SpawnOptions | undefined]
    const handle = await context.process.spawn(command, argv, opts)
    const handleId = registerHandle("spawn", handle as unknown as object, ["kill", "alive"])
    void handle.exit.then((exit: ProcessExit) => {
      sendHandleEvent(handleId, "exit", exit)
    })
    return {
      handleId,
      props: {
        id: handle.id,
        pid: handle.pid,
      },
      streams: {
        stdin: registerInStream(handle.stdin),
        stdout: registerOutStream(handle.stdout),
        stderr: registerOutStream(handle.stderr),
      },
    }
  })

  handlers.set("net.http.fetch", async (args) => {
    const [url, init] = args as [string, HttpRequestInit | undefined]
    const response = await context.net.http.fetch(url, init)
    const handleId = registerHandle("http", response as unknown as object, [
      "arrayBuffer",
      "text",
      "json",
      "cancel",
    ])
    return {
      handleId,
      props: {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
        url: response.url,
      },
      stream: registerOutStream(response.body),
    }
  })

  handlers.set("net.ws.connect", async (args) => {
    const [url, opts] = args as [string, WsConnectOptions | undefined]
    const connection = await context.net.ws.connect(url, opts)
    const handleId = registerHandle("ws", connection as unknown as object, ["send", "close"])
    void connection.closed.then((info: WsCloseInfo) => {
      sendHandleEvent(handleId, "closed", info)
    })
    return {
      handleId,
      props: {
        id: connection.id,
        url: connection.url,
        protocol: connection.protocol,
      },
    }
  })

  handlers.set("agent.start", async (args) => {
    const handle = await context.agent.start(args[0] as Parameters<Context["agent"]["start"]>[0])
    const handleId = registerHandle("agent", handle as unknown as object, [
      "prompt",
      "steer",
      "abort",
      "stop",
      "messages",
      "focus",
    ])
    return {
      handleId,
      props: {
        id: handle.id,
        cwd: handle.cwd,
        access: handle.access,
        status: handle.status,
      },
    }
  })

  handlers.set("agent.run", args => context.agent.run(args[0] as Parameters<Context["agent"]["run"]>[0]))
  handlers.set("agent.list", () => context.agent.list())

  handlers.set("agent.on", (args) => {
    const handleId = args[0] as number
    const record = handles.get(handleId)
    if (record === undefined || record.kind !== "agent")
      throw new ContextError("ENOENT", `agent session ${handleId} is missing`)
    const handle = record.target as unknown as AgentSessionHandle
    const dispose = handle.on(args[1] as (event: AgentEvent) => void)
    return {
      handleId: registerDispose(dispose),
    }
  })

  handlers.set("stream.pull", async (args) => {
    const streamId = args[0] as number
    const entry = outStreams.get(streamId)
    if (entry === undefined)
      throw new ContextError("ENOENT", `stream ${streamId} is missing`)
    entry.reader ??= entry.source.getReader()
    const result = await entry.reader.read()
    if (result.done) {
      outStreams.delete(streamId)
      return { done: true }
    }
    return {
      done: false,
      chunk: result.value,
    }
  })

  handlers.set("stream.cancel", (args) => {
    const streamId = args[0] as number
    const entry = outStreams.get(streamId)
    if (entry === undefined)
      return
    outStreams.delete(streamId)
    if (entry.reader !== null)
      void entry.reader.cancel().catch(() => undefined)
    else
      void entry.source.cancel().catch(() => undefined)
  })

  handlers.set("stream.write", async (args) => {
    const streamId = args[0] as number
    const chunk = args[1] as Uint8Array
    const entry = inStreams.get(streamId)
    if (entry === undefined)
      throw new ContextError("ENOENT", `stream ${streamId} is missing`)
    entry.writer ??= entry.target.getWriter()
    await entry.writer.write(chunk)
  })

  handlers.set("stream.close", async (args) => {
    const streamId = args[0] as number
    const entry = inStreams.get(streamId)
    if (entry === undefined)
      return
    inStreams.delete(streamId)
    entry.writer ??= entry.target.getWriter()
    await entry.writer.close()
  })

  handlers.set("stream.abort", (args) => {
    const streamId = args[0] as number
    const entry = inStreams.get(streamId)
    if (entry === undefined)
      return
    inStreams.delete(streamId)
    if (entry.writer !== null)
      void entry.writer.abort().catch(() => undefined)
    else
      void entry.target.abort().catch(() => undefined)
  })

  handlers.set("handle.call", async (args) => {
    const handleId = args[0] as number
    const method = args[1] as string
    const callArgs = Array.isArray(args[2])
      ? args[2]
      : []
    const record = handles.get(handleId)
    if (record === undefined)
      throw new ContextError("ENOENT", `handle ${handleId} is missing`)
    if (!record.allowed.includes(method))
      throw new ContextError("EINVAL", `handle method not allowed: ${method}`)
    const fn = (record.target as Record<string, unknown>)[method]
    if (typeof fn !== "function")
      throw new ContextError("EINVAL", `handle method missing: ${method}`)
    return await (fn as (...a: unknown[]) => unknown).apply(record.target, callArgs)
  })

  handlers.set("handle.release", (args) => {
    const handleId = args[0] as number
    const dispose = disposers.get(handleId)
    if (dispose === undefined)
      return
    disposers.delete(handleId)
    dispose()
  })

  const dispatch = (method: string, args: unknown[]): unknown => {
    const handler = handlers.get(method)
    if (handler === undefined)
      throw new ContextError("EINVAL", `unknown context method: ${method}`)
    return handler(args)
  }

  const dispose = (): void => {
    for (const disposer of disposers.values()) {
      try {
        disposer()
      }
      catch {
        // 清理阶段忽略单个 disposer 错误
      }
    }
    disposers.clear()
    handles.clear()
    for (const entry of outStreams.values()) {
      if (entry.reader !== null)
        void entry.reader.cancel().catch(() => undefined)
      else
        void entry.source.cancel().catch(() => undefined)
    }
    outStreams.clear()
    for (const entry of inStreams.values())
      void entry.target.abort().catch(() => undefined)
    inStreams.clear()
    handlers.clear()
    peer = null
  }

  return {
    attachPeer(next) {
      peer = next
    },
    dispatch,
    notify(method, args) {
      try {
        void Promise.resolve(dispatch(method, args)).catch(() => undefined)
      }
      catch {
        // 通知类调用忽略错误
      }
    },
    dispose,
  }
}
