import type { SandboxInitMessage, SandboxInitPayload, SandboxReadyMessage } from "./protocol"

interface PluginModule {
  default?: unknown
  icon?: unknown
}

function pluginModule(): PluginModule | null {
  const value = (globalThis as typeof globalThis & { __iotaboxPlugin?: unknown }).__iotaboxPlugin
  if (value === null || typeof value !== "object")
    return null
  return value as PluginModule
}

function validateDefinition(): void {
  const mod = pluginModule()
  if (mod === null)
    throw new Error("插件产物未导出 __iotaboxPlugin")
  const definition = mod.default
  if (definition === null || typeof definition !== "object")
    throw new Error("插件默认导出必须是定义对象")
  const raw = definition as Record<string, unknown>
  if (raw.ui !== undefined && raw.ui !== null && typeof raw.ui !== "function")
    throw new Error("插件定义的 ui 需要是组件或 null")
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
    validateDefinition()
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
  }
}

window.addEventListener("message", handleInit)
