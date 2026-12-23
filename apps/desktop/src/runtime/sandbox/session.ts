import type { Context, DeclaredCapability } from "@iotabox/types"
import type { SandboxAssets } from "./assets"
import type { SandboxInitMessage, SandboxInitPayload, SandboxReadyMessage } from "./protocol"
import { loadSandboxAssets } from "./assets"
import { buildSandboxDocument } from "./document"

export type SandboxSessionState = "created" | "loading" | "running" | "failed" | "stopped"

export interface SandboxPluginInput {
  code: string
  css?: string | null
}

export interface SandboxSessionOptions {
  context: Context
  capabilities: DeclaredCapability[]
  source: "builtin" | "external"
  plugin: SandboxPluginInput
  container: HTMLElement
  onError?: (error: Error) => void
}

export interface SandboxSession {
  readonly instanceId: string
  readonly frame: HTMLIFrameElement
  readonly state: SandboxSessionState
  start: () => Promise<void>
  stop: () => void
}

const LOAD_TIMEOUT_MS = 10_000

function makeFrame(): HTMLIFrameElement {
  const frame = document.createElement("iframe")
  frame.setAttribute("sandbox", "allow-scripts")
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
  let state: SandboxSessionState = "created"
  let port: MessagePort | null = null
  let assetsPromise: Promise<SandboxAssets> | null = null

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
      })
      const loaded = waitLoad(frame)
      options.container.appendChild(frame)
      await loaded

      const channel = new MessageChannel()
      port = channel.port1
      const token = crypto.randomUUID()
      const signal = context.self.signal
      const payload: SandboxInitPayload = {
        token,
        instanceId: context.self.id,
        pluginId: context.self.pluginId,
        surface: context.ui.surface,
        widgetId: context.ui.widgetId,
        args: context.self.args,
        paths: context.paths,
        capabilities: options.capabilities,
        source: options.source,
        aborted: signal.aborted,
      }
      const ready = waitReady(port, token)
      const init: SandboxInitMessage = {
        type: "iotabox:init",
        payload,
        port: channel.port2,
      }
      frame.contentWindow?.postMessage(init, "*", [channel.port2])
      await ready
      state = "running"
    }
    catch (error) {
      stop()
      fail(error)
      throw error
    }
  }

  return {
    instanceId: context.self.id,
    frame,
    get state() {
      return state
    },
    start,
    stop,
  }
}
