import type { Context, ContextErrorCode, DeclaredCapability } from "@iotabox/types"
import type { SandboxAssets } from "./assets"
import type { SandboxInitMessage, SandboxInitPayload, SandboxReadyMessage } from "./protocol"
import { ContextError } from "@iotabox/types"
import { loadSandboxAssets } from "./assets"
import { buildSandboxDocument } from "./document"
import { createHostBridge } from "./host"
import { RpcPeer } from "./rpc"
import { collectThemeCss, subscribeTheme } from "./theme"

export type SandboxSessionState = "created" | "loading" | "running" | "failed" | "stopped"

export interface SandboxPluginInput {
  code: string
  css?: string | null
}

export interface SandboxSessionOptions {
  context?: Context
  pluginId?: string
  capabilities: DeclaredCapability[]
  source: "builtin" | "external"
  mode?: "instance" | "descriptor"
  plugin: SandboxPluginInput
  container: HTMLElement
  onError?: (error: Error) => void
  onEvent?: (name: string, payload: unknown) => void
}

export interface SandboxSession {
  readonly instanceId: string
  readonly frame: HTMLIFrameElement
  readonly state: SandboxSessionState
  start: () => Promise<void>
  stop: () => void
  call: <T = unknown>(method: string, args?: unknown[]) => Promise<T>
  sendEvent: (name: string, payload?: unknown) => void
}

const LOAD_TIMEOUT_MS = 10_000

function makeFrame(): HTMLIFrameElement {
  const frame = document.createElement("iframe")
  frame.setAttribute("sandbox", "allow-scripts")
  frame.setAttribute("allow", "clipboard-read; clipboard-write")
  frame.style.width = "100%"
  frame.style.height = "100%"
  frame.style.border = "0"
  frame.style.display = "block"
  frame.style.background = "transparent"
  return frame
}

function waitLoad(frame: HTMLIFrameElement): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("沙箱 iframe 加载超时")), LOAD_TIMEOUT_MS)
    frame.addEventListener("load", () => {
      clearTimeout(timer)
      resolve()
    }, { once: true })
  })
}

function waitReady(port: MessagePort, token: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined

    function cleanup(): void {
      clearTimeout(timer)
      port.removeEventListener("message", onMessage)
    }

    function onMessage(event: MessageEvent): void {
      const message = event.data as Partial<SandboxReadyMessage> | null
      if (message?.type !== "iotabox:ready" || message.token !== token)
        return
      cleanup()
      if (message.ok === true)
        resolve()
      else
        reject(new Error(message.error ?? "沙箱初始化失败"))
    }

    timer = setTimeout(() => {
      cleanup()
      reject(new Error("沙箱初始化超时"))
    }, LOAD_TIMEOUT_MS)
    port.addEventListener("message", onMessage)
    port.start()
  })
}

/** 创建一个插件实例的沙箱 iframe 会话 */
export function createSandboxSession(options: SandboxSessionOptions): SandboxSession {
  const frame = makeFrame()
  const { context } = options
  const mode = options.mode ?? "instance"
  const pluginId = context?.self.pluginId ?? options.pluginId
  if (pluginId === undefined)
    throw new Error("sandbox session requires context or pluginId")
  const instanceId = context?.self.id ?? `describe-${pluginId}`
  let state: SandboxSessionState = "created"
  let port: MessagePort | null = null
  let peer: RpcPeer | null = null
  let bridge: ReturnType<typeof createHostBridge> | null = null
  let assetsPromise: Promise<SandboxAssets> | null = null
  let detachAbort: (() => void) | null = null
  let detachTheme: (() => void) | null = null

  const fail = (error: unknown): void => {
    state = "failed"
    const normalized = error instanceof Error
      ? error
      : new Error(String(error))
    options.onError?.(normalized)
  }

  const stop = (): void => {
    if (state === "stopped")
      return
    state = "stopped"
    detachAbort?.()
    detachAbort = null
    detachTheme?.()
    detachTheme = null
    bridge?.dispose()
    bridge = null
    peer?.dispose()
    peer = null
    port?.close()
    port = null
    frame.remove()
  }

  const start = async (): Promise<void> => {
    if (state !== "created")
      return
    state = "loading"
    try {
      assetsPromise ??= loadSandboxAssets()
      const assets = await assetsPromise
      frame.srcdoc = buildSandboxDocument({
        runtimeJs: assets.runtimeJs,
        runtimeCss: assets.runtimeCss,
        bootstrapJs: assets.bootstrapJs,
        pluginJs: options.plugin.code,
        pluginCss: options.plugin.css,
        themeCss: collectThemeCss(),
      })
      const loaded = waitLoad(frame)
      options.container.appendChild(frame)
      await loaded

      const channel = new MessageChannel()
      port = channel.port1
      const token = crypto.randomUUID()
      const signal = context?.self.signal
      const payload: SandboxInitPayload = {
        token,
        mode,
        production: !import.meta.env.DEV,
        instanceId,
        pluginId,
        surface: context?.ui.surface ?? "tab",
        widgetId: context?.ui.widgetId ?? null,
        args: context?.self.args ?? null,
        paths: context?.paths ?? {
          data: "",
          temp: "",
          cwd: null,
        },
        capabilities: options.capabilities,
        source: options.source,
        aborted: signal?.aborted ?? false,
      }
      const ready = waitReady(port, token)
      const init: SandboxInitMessage = {
        type: "iotabox:init",
        payload,
        port: channel.port2,
      }
      frame.contentWindow?.postMessage(init, "*", [channel.port2])
      await ready

      let hostBridge: ReturnType<typeof createHostBridge> | null = null
      if (context !== undefined) {
        hostBridge = createHostBridge(context)
        bridge = hostBridge
      }
      const rpc = new RpcPeer(port, {
        call: (method, args) => {
          if (hostBridge === null)
            throw new ContextError("EINVAL", "descriptor session has no context")
          return hostBridge.dispatch(method, args)
        },
        notify: (method, args) => {
          hostBridge?.notify(method, args)
        },
        makeError: (shape) => {
          if (shape.code !== undefined)
            return new ContextError(shape.code as ContextErrorCode, shape.message, shape.detail)
          return new Error(shape.message)
        },
        formatError: (error) => {
          const shape = error as { code?: unknown, message?: unknown } | null
          const code = typeof shape?.code === "string"
            ? shape.code
            : undefined
          const message = typeof shape?.message === "string"
            ? shape.message
            : String(error)
          return {
            code,
            message: message.length > 2000
              ? `${message.slice(0, 2000)}...`
              : message,
          }
        },
      })
      peer = rpc
      hostBridge?.attachPeer(rpc)
      rpc.onEvent((name, eventPayload) => {
        if (name === "error") {
          const message = (eventPayload as { message?: string } | undefined)?.message ?? "沙箱运行错误"
          if (message.startsWith("ResizeObserver loop"))
            return
          options.onError?.(new Error(message))
          return
        }
        options.onEvent?.(name, eventPayload)
      })

      detachTheme = subscribeTheme((css) => {
        rpc.sendEvent("theme", css)
      })

      if (signal !== undefined) {
        const onAbort = (): void => {
          const reason = signal.reason
          rpc.sendEvent("abort", {
            reason: typeof reason === "string"
              ? reason
              : undefined,
          })
        }
        if (!signal.aborted)
          signal.addEventListener("abort", onAbort, { once: true })
        else
          onAbort()
        detachAbort = () => {
          signal.removeEventListener("abort", onAbort)
        }
      }
      state = "running"
    }
    catch (error) {
      stop()
      fail(error)
      throw error
    }
  }

  return {
    instanceId,
    frame,
    get state() {
      return state
    },
    start,
    stop,
    call<T = unknown>(method: string, args: unknown[] = []): Promise<T> {
      if (peer === null)
        return Promise.reject(new Error("sandbox session is not running"))
      return peer.call(method, args) as Promise<T>
    },
    sendEvent(name: string, payload?: unknown): void {
      peer?.sendEvent(name, payload)
    },
  }
}
