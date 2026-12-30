import type { AgentRunResult, AgentSessionInfo, Context, DeclaredCapability, InstanceHooks, ProcessExit, StoreNamespace, WidgetSpan, WsCloseInfo } from "@iotabox/types"
import type { SandboxInitMessage, SandboxInitPayload, SandboxReadyMessage } from "./protocol"
import type { RpcErrorShape } from "./rpc"
import { describeDefinition } from "./descriptor"
import { installIframeNativeBehaviors } from "./iframe-menu"
import { RpcPeer } from "./rpc"

interface RuntimeModules {
  react: {
    createElement: (type: unknown, props: Record<string, unknown> | null) => unknown
    useState: <T>(initial: T | (() => T)) => [T, (next: T | ((prev: T) => T)) => void]
    useEffect: (effect: () => void | (() => void), deps?: readonly unknown[]) => void
  }
  reactDomClient: {
    createRoot: (container: Element) => { render: (node: unknown) => void }
  }
  types: {
    ContextError: new (code: string, message: string, cause?: unknown) => Error
    BUILTIN_ONLY_CAPABILITIES: readonly string[]
  }
}

interface PluginModule {
  default?: unknown
  icon?: unknown
}

interface WidgetActionShape {
  id: string
  title: string
  run: (ctx: Context) => unknown
  enabled?: (ctx: Context) => boolean | Promise<boolean>
}

interface WidgetDefinitionShape {
  id: string
  name?: string
  view?: unknown
  actions?: WidgetActionShape[]
}

interface DefinitionShape {
  ui?: unknown
  hooks?: InstanceHooks
  widget?: WidgetDefinitionShape[]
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

const PROCESS_METHODS = [
  "exec",
  "which",
  "open",
] as const

function runtimeModules(): RuntimeModules {
  return (globalThis as typeof globalThis & { __iotabox: RuntimeModules }).__iotabox
}

function pluginModule(): PluginModule | null {
  const value = (globalThis as typeof globalThis & { __iotaboxPlugin?: unknown }).__iotaboxPlugin
  if (value === null || typeof value !== "object")
    return null
  return value as PluginModule
}

function pluginDefinition(): DefinitionShape {
  const mod = pluginModule()
  if (mod === null)
    throw new Error("插件产物未导出 __iotaboxPlugin")
  const definition = mod.default
  if (definition === null || typeof definition !== "object")
    throw new Error("插件默认导出必须是定义对象")
  const raw = definition as Record<string, unknown>
  if (raw.ui !== undefined && raw.ui !== null && typeof raw.ui !== "function")
    throw new Error("插件定义的 ui 需要是组件或 null")
  return definition as DefinitionShape
}

function canCapability(payload: SandboxInitPayload, runtime: RuntimeModules, capability: string): boolean {
  if (runtime.types.BUILTIN_ONLY_CAPABILITIES.includes(capability) && payload.source !== "builtin")
    return false
  if (payload.capabilities.includes(capability as DeclaredCapability))
    return true
  if (capability.startsWith("endpoints:invoke:"))
    return payload.capabilities.includes("endpoints:invoke")
  return false
}

const handleLast = new Map<string, unknown>()
const handleSubs = new Map<string, Set<(payload: unknown) => void>>()

function eventKey(handleId: number, name: string): string {
  return `${handleId}:${name}`
}

function dispatchHandleEvent(handleId: number, name: string, payload: unknown): void {
  const key = eventKey(handleId, name)
  handleLast.set(key, payload)
  const subs = handleSubs.get(key)
  if (subs === undefined)
    return
  for (const callback of [...subs])
    callback(payload)
}

function onHandleEvent(handleId: number, name: string, callback: (payload: unknown) => void): () => void {
  const key = eventKey(handleId, name)
  if (handleLast.has(key)) {
    const payload = handleLast.get(key)
    queueMicrotask(() => {
      callback(payload)
    })
  }
  let subs = handleSubs.get(key)
  if (subs === undefined) {
    subs = new Set()
    handleSubs.set(key, subs)
  }
  subs.add(callback)
  return () => {
    subs?.delete(callback)
  }
}

function readableStream(peer: RpcPeer, streamId: number): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const result = await peer.call("stream.pull", [streamId]) as { done: boolean, chunk?: Uint8Array }
        if (result.done)
          controller.close()
        else if (result.chunk !== undefined)
          controller.enqueue(result.chunk)
      }
      catch (error) {
        controller.error(error instanceof Error
          ? error
          : new Error(String(error)))
      }
    },
    cancel() {
      peer.notify("stream.cancel", [streamId])
    },
  })
}

function writableStream(peer: RpcPeer, streamId: number): WritableStream<Uint8Array> {
  return new WritableStream<Uint8Array>({
    write: chunk => peer.call("stream.write", [streamId, chunk]) as Promise<void>,
    close: () => peer.call("stream.close", [streamId]) as Promise<void>,
    abort: () => {
      peer.notify("stream.abort", [streamId])
    },
  })
}

function createContextProxy(peer: RpcPeer, payload: SandboxInitPayload, runtime: RuntimeModules): Context {
  const call = <T = unknown>(method: string, args: unknown[] = []): Promise<T> => peer.call(method, args) as Promise<T>
  const notify = (method: string, args: unknown[] = []): void => {
    peer.notify(method, args)
  }
  const reportError = (error: unknown): void => {
    peer.sendEvent("error", {
      message: error instanceof Error
        ? error.message
        : String(error),
    })
  }
  const handleCall = (handleId: number, method: string, args: unknown[] = []): void => {
    notify("handle.call", [handleId, method, args])
  }
  const can = (capability: string): boolean => canCapability(payload, runtime, capability)

  function subscribe(method: string, args: unknown[]): () => void {
    let disposed = false
    let handleId: number | null = null
    void call<{ handleId: number }>(method, args).then((result) => {
      handleId = result.handleId
      if (disposed)
        notify("handle.release", [handleId])
    }).catch((error: unknown) => {
      if (!disposed)
        reportError(error)
    })
    return () => {
      if (disposed)
        return
      disposed = true
      if (handleId !== null)
        notify("handle.release", [handleId])
    }
  }

  function apiProxy<T>(prefix: string, methods: readonly string[]): T {
    const out: Record<string, unknown> = {}
    for (const method of methods)
      out[method] = (...args: unknown[]) => call(`${prefix}.${method}`, args)
    return out as T
  }

  function storeNamespace(namespace: "instance" | "plugin" | "global", read: string): StoreNamespace {
    const base = `store.${namespace}`
    return {
      get: <T = unknown>(key: string) => call<T | undefined>(`${base}.get`, [key]),
      set: (key, value) => call(`${base}.set`, [key, value]),
      delete: key => call(`${base}.delete`, [key]),
      keys: () => call<string[]>(`${base}.keys`),
      watch: (key, cb) => {
        if (!can(read))
          return () => undefined
        return subscribe(`${base}.watch`, [key, cb])
      },
    }
  }

  const abortController = new AbortController()
  if (payload.aborted)
    abortController.abort()

  peer.onEvent((name, eventPayload) => {
    if (name === "abort") {
      const reason = (eventPayload as { reason?: unknown } | undefined)?.reason
      abortController.abort(reason)
    }
  })

  const context: Context = {
    self: {
      id: payload.instanceId,
      pluginId: payload.pluginId,
      args: payload.args,
      signal: abortController.signal,
      stop: () => call("self.stop"),
      abort: (reason?: string) => call("self.abort", [reason]),
    },
    log: {
      debug: (msg, meta) => notify("log.debug", [msg, meta]),
      info: (msg, meta) => notify("log.info", [msg, meta]),
      warn: (msg, meta) => notify("log.warn", [msg, meta]),
      error: (msg, meta) => notify("log.error", [msg, meta]),
    },
    paths: {
      data: payload.paths.data,
      temp: payload.paths.temp,
      cwd: payload.paths.cwd,
    },
    fs: apiProxy<Context["fs"]>("fs", FS_METHODS),
    process: {
      ...apiProxy<Pick<Context["process"], "exec" | "which" | "open">>("process", PROCESS_METHODS),
      spawn: (command, argv, opts) => call<{
        handleId: number
        props: { id: string, pid: number }
        streams: { stdin: number | null, stdout: number | null, stderr: number | null }
      }>("process.spawn", [command, argv, opts]).then((result) => {
        let resolveExit: (exit: ProcessExit) => void = () => undefined
        const exit = new Promise<ProcessExit>((resolve) => {
          resolveExit = resolve
        })
        onHandleEvent(result.handleId, "exit", payload => resolveExit(payload as ProcessExit))
        return {
          id: result.props.id,
          pid: result.props.pid,
          stdin: result.streams.stdin === null
            ? null
            : writableStream(peer, result.streams.stdin),
          stdout: result.streams.stdout === null
            ? null
            : readableStream(peer, result.streams.stdout),
          stderr: result.streams.stderr === null
            ? null
            : readableStream(peer, result.streams.stderr),
          exit,
          kill: (signal?: "SIGTERM" | "SIGINT" | "SIGKILL") => call("handle.call", [
            result.handleId,
            "kill",
            [signal],
          ]) as Promise<void>,
          alive: () => call<boolean>("handle.call", [result.handleId, "alive"]),
          onExit: callback => onHandleEvent(result.handleId, "exit", payload => callback(payload as ProcessExit)),
        }
      }),
    },
    instances: apiProxy<Context["instances"]>("instances", INSTANCES_METHODS),
    endpoints: {
      expose: (name, handler) => {
        if (!can("endpoints:expose"))
          throw new runtime.types.ContextError("EPERM", "endpoints.expose requires endpoints:expose")
        return subscribe("endpoints.expose", [name, handler])
      },
      invoke: (target, name, payloadValue, opts) => call("endpoints.invoke", [target, name, payloadValue, opts]),
      list: () => call("endpoints.list"),
    },
    registry: apiProxy<Context["registry"]>("registry", REGISTRY_METHODS),
    net: {
      http: {
        fetch: (url, init) => call<{
          handleId: number
          props: { status: number, statusText: string, headers: Record<string, string>, url: string }
          stream: number | null
        }>("net.http.fetch", [url, init]).then(result => ({
          status: result.props.status,
          statusText: result.props.statusText,
          headers: result.props.headers,
          url: result.props.url,
          body: result.stream === null
            ? new ReadableStream<Uint8Array>()
            : readableStream(peer, result.stream),
          arrayBuffer: () => call<Uint8Array>("handle.call", [result.handleId, "arrayBuffer"]),
          text: () => call<string>("handle.call", [result.handleId, "text"]),
          json: <T = unknown>() => call<T>("handle.call", [result.handleId, "json"]),
          cancel: () => call("handle.call", [result.handleId, "cancel"]) as Promise<void>,
        })),
      },
      ws: {
        connect: (url, opts) => call<{
          handleId: number
          props: { id: string, url: string, protocol: string | null }
        }>("net.ws.connect", [url, opts]).then((result) => {
          let resolveClosed: (info: WsCloseInfo) => void = () => undefined
          const closed = new Promise<WsCloseInfo>((resolve) => {
            resolveClosed = resolve
          })
          onHandleEvent(result.handleId, "closed", payload => resolveClosed(payload as WsCloseInfo))
          return {
            id: result.props.id,
            url: result.props.url,
            protocol: result.props.protocol,
            send: message => call("handle.call", [
              result.handleId,
              "send",
              [message],
            ]) as Promise<void>,
            close: (code?: number, reason?: string) => call("handle.call", [
              result.handleId,
              "close",
              [code, reason],
            ]) as Promise<void>,
            closed,
          }
        }),
      },
    },
    host: apiProxy<Context["host"]>("host", HOST_METHODS),
    task: {
      create: options => call<{ id: string, handleId: number }>("task.create", [options]).then(({ id, handleId }) => ({
        id,
        setTitle: (title: string) => handleCall(handleId, "setTitle", [title]),
        setDetail: (detail: string | null) => handleCall(handleId, "setDetail", [detail]),
        setProgress: progress => handleCall(handleId, "setProgress", [progress]),
        finish: () => handleCall(handleId, "finish"),
        fail: (detail?: string) => handleCall(handleId, "fail", [detail]),
        remove: () => handleCall(handleId, "remove"),
      })),
    },
    toast: text => call<void>("toast", [text]),
    notify: options => call<{ id: string, handleId: number }>("notify", [options]).then(({ id, handleId }) => ({
      id,
      dismiss: () => handleCall(handleId, "dismiss"),
    })),
    alert: options => call<boolean>("alert", [options]),
    ui: {
      surface: payload.surface,
      widgetId: payload.widgetId,
      setTitle: title => call("ui.setTitle", [title]),
      setBadge: text => call("ui.setBadge", [text]),
      focus: () => call("ui.focus"),
      close: () => call("ui.close"),
      guard: fn => call<{ handleId: number }>("ui.guard", [fn]).then(({ handleId }) => () => {
        notify("handle.release", [handleId])
      }),
    },
    store: {
      instance: storeNamespace("instance", "store:instance"),
      plugin: storeNamespace("plugin", "store:plugin"),
      global: storeNamespace("global", "store:global:read"),
    },
    agent: {
      start: opts => call<{
        handleId: number
        props: { id: string, cwd: string, access: "read" | "write" | "exec", status: "starting" | "idle" | "running" | "stopped" }
      }>("agent.start", [opts]).then((result) => {
        const handleId = result.handleId
        return {
          id: result.props.id,
          cwd: result.props.cwd,
          access: result.props.access,
          status: result.props.status,
          prompt: (text, promptOpts) => call("handle.call", [
            handleId,
            "prompt",
            [text, promptOpts],
          ]) as Promise<"started" | "queued" | "handled">,
          steer: text => call("handle.call", [
            handleId,
            "steer",
            [text],
          ]) as Promise<void>,
          abort: () => call("handle.call", [handleId, "abort"]) as Promise<void>,
          stop: () => call("handle.call", [handleId, "stop"]) as Promise<void>,
          messages: () => call<unknown[]>("handle.call", [handleId, "messages"]),
          on: callback => subscribe("agent.on", [handleId, callback]),
          focus: () => call("handle.call", [handleId, "focus"]) as Promise<void>,
        }
      }),
      run: opts => call<AgentRunResult>("agent.run", [opts]),
      list: () => call<AgentSessionInfo[]>("agent.list"),
    },
    can: capability => can(capability),
  }

  return context
}

function mountSurface(runtime: RuntimeModules, definition: DefinitionShape, ctx: Context, payload: SandboxInitPayload, peer: RpcPeer): void {
  if (payload.mode === "descriptor")
    return
  const container = document.getElementById("root")
  if (container === null)
    throw new Error("沙箱缺少根节点")
  const root = runtime.reactDomClient.createRoot(container)

  if (payload.surface === "widget") {
    const widget = Array.isArray(definition.widget)
      ? definition.widget.find(item => item.id === payload.widgetId)
      : undefined
    const view = widget?.view
    if (widget === undefined || typeof view !== "function")
      throw new Error(`插件缺少小组件: ${String(payload.widgetId)}`)

    const surface = document.createElement("div")
    surface.dataset.iotaboxWidgetSurface = ""
    surface.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;display:flex;flex-direction:column;min-width:0;min-height:0"
    container.appendChild(surface)
    const widgetRoot = runtime.reactDomClient.createRoot(surface)

    peer.onEvent((name, eventPayload) => {
      if (name !== "widget.layout")
        return
      const next = eventPayload as { promoted?: unknown, card?: { x?: unknown, y?: unknown, width?: unknown, height?: unknown } } | undefined
      const card = next?.card
      if (next?.promoted === true && card !== undefined
        && typeof card.x === "number" && typeof card.y === "number"
        && typeof card.width === "number" && typeof card.height === "number") {
        surface.style.left = `${card.x}px`
        surface.style.top = `${card.y}px`
        surface.style.width = `${card.width}px`
        surface.style.height = `${card.height}px`
        return
      }
      surface.style.left = "0"
      surface.style.top = "0"
      surface.style.width = "100%"
      surface.style.height = "100%"
    })

    function WidgetRoot(): unknown {
      const [size, setSize] = runtime.react.useState<WidgetSpan>({ w: 1, h: 1 })
      runtime.react.useEffect(() => peer.onEvent((name, eventPayload) => {
        if (name !== "widget.size")
          return
        const next = eventPayload as { w?: unknown, h?: unknown } | undefined
        if (typeof next?.w === "number" && typeof next?.h === "number")
          setSize({ w: next.w, h: next.h })
      }), [])
      return runtime.react.createElement(view, { ctx, size })
    }

    widgetRoot.render(runtime.react.createElement(WidgetRoot, null))
    return
  }

  const view = definition.ui
  if (typeof view !== "function")
    return
  root.render(runtime.react.createElement(view, { ctx }))
}

function startPeer(port: MessagePort, payload: SandboxInitPayload): void {
  const runtime = runtimeModules()
  const definition = pluginDefinition()
  if (payload.mode === "instance")
    installIframeNativeBehaviors(payload.production)
  let context: Context | null = null
  let handlers: Record<string, (args: unknown[]) => unknown> = {}
  const peer = new RpcPeer(port, {
    call: (method, args) => {
      const handler = handlers[method]
      if (handler === undefined)
        throw new runtime.types.ContextError("EINVAL", `unknown sandbox method: ${method}`)
      return handler(args)
    },
    makeError: (shape: RpcErrorShape) => {
      if (shape.code !== undefined)
        return new runtime.types.ContextError(shape.code, shape.message, shape.detail)
      return new Error(shape.message)
    },
  })

  context = createContextProxy(peer, payload, runtime)
  const activeContext = context

  if (payload.surface === "widget" && payload.mode !== "descriptor") {
    let overlayDepth = 0
    let pendingOpen: { resolve: () => void, timer: ReturnType<typeof setTimeout> } | null = null

    const settleOpen = (): void => {
      if (pendingOpen === null)
        return
      clearTimeout(pendingOpen.timer)
      pendingOpen.resolve()
      pendingOpen = null
    }

    peer.onEvent((name, eventPayload) => {
      if (name !== "overlay.ack")
        return
      if ((eventPayload as { open?: unknown } | undefined)?.open === true)
        settleOpen()
    })

    ;(globalThis as typeof globalThis & { __iotaboxOverlayHost?: { begin: () => Promise<void>, end: () => void } }).__iotaboxOverlayHost = {
      begin: () => {
        overlayDepth += 1
        if (overlayDepth > 1)
          return Promise.resolve()
        peer.sendEvent("overlay.state", { open: true })
        return new Promise<void>((resolve) => {
          const timer = setTimeout(() => {
            pendingOpen = null
            resolve()
          }, 200)
          pendingOpen = { resolve, timer }
        })
      },
      end: () => {
        overlayDepth = Math.max(0, overlayDepth - 1)
        settleOpen()
        if (overlayDepth === 0)
          peer.sendEvent("overlay.state", { open: false })
      },
    }
  }

  const requireContext = (): Context => {
    if (context === null)
      throw new Error("sandbox context is not ready")
    return context
  }

  const widgetOf = (): WidgetDefinitionShape | undefined => (Array.isArray(definition.widget)
    ? definition.widget.find(item => item.id === payload.widgetId)
    : undefined)

  handlers = {
    "ping": () => "pong",
    "describe": () => describeDefinition(definition, payload.capabilities),
    "lifecycle": async (args) => {
      const name = args[0]
      const hooks = definition.hooks
      if (name === "init")
        return await hooks?.onInit?.(requireContext())
      if (name === "mount") {
        await hooks?.onMount?.(requireContext())
        mountSurface(runtime, definition, activeContext, payload, peer)
        return
      }
      if (name === "reactivate") {
        await hooks?.onReactivate?.(requireContext(), args[1])
        return
      }
      if (name === "stop") {
        await hooks?.onStop?.(requireContext())
        return
      }
      if (name === "error") {
        const raw = args[1] as { name?: unknown, message?: unknown } | string | undefined
        const error = typeof raw === "string"
          ? new Error(raw)
          : Object.assign(new Error(typeof raw?.message === "string"
              ? raw.message
              : "instance error"), {
              name: typeof raw?.name === "string"
                ? raw.name
                : "Error",
            })
        await hooks?.onError?.(requireContext(), error)
      }
    },
    "widget.action": async (args) => {
      const action = widgetOf()?.actions?.find(item => item.id === args[0])
      if (action === undefined)
        throw new Error(`widget action ${String(args[0])} is missing`)
      await action.run(requireContext())
    },
    "widget.actionEnabled": async (args) => {
      const action = widgetOf()?.actions?.find(item => item.id === args[0])
      if (action === undefined)
        return false
      return (await action.enabled?.(requireContext())) ?? true
    },
  }

  peer.onEvent((name, eventPayload) => {
    if (name === "theme") {
      const style = document.querySelector("style[data-iotabox-theme]")
      if (style !== null && typeof eventPayload === "string")
        style.textContent = eventPayload
      return
    }
    if (name !== "handle.event")
      return
    const payloadEvent = eventPayload as { handleId?: unknown, event?: unknown, payload?: unknown }
    if (typeof payloadEvent.handleId === "number" && typeof payloadEvent.event === "string")
      dispatchHandleEvent(payloadEvent.handleId, payloadEvent.event, payloadEvent.payload)
  })

  const reportWindowError = (message: string): void => {
    if (message.startsWith("ResizeObserver loop"))
      return
    peer.sendEvent("error", { message })
  }

  window.addEventListener("error", (event) => {
    reportWindowError(event.message)
  })
  window.addEventListener("unhandledrejection", (event) => {
    reportWindowError(event.reason instanceof Error
      ? event.reason.message
      : String(event.reason))
  })
}

function handleInit(event: MessageEvent): void {
  if (event.source !== window.parent)
    return
  const message = event.data as Partial<SandboxInitMessage> | null
  if (message?.type !== "iotabox:init" || message.payload === undefined)
    return
  const port = message.port ?? event.ports[0]
  if (!(port instanceof MessagePort))
    return

  event.stopImmediatePropagation()
  window.removeEventListener("message", handleInit)
  const payload = message.payload as SandboxInitPayload

  try {
    pluginDefinition()
    const ready: SandboxReadyMessage = {
      type: "iotabox:ready",
      token: payload.token,
      ok: true,
    }
    port.postMessage(ready)
  }
  catch (error) {
    const ready: SandboxReadyMessage = {
      type: "iotabox:ready",
      token: payload.token,
      ok: false,
      error: error instanceof Error
        ? error.message
        : String(error),
    }
    port.postMessage(ready)
    return
  }

  startPeer(port, payload)
}

window.addEventListener("message", handleInit)
