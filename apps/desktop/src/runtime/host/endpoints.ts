import type { EndpointOwner } from "@iotabox/context"
import type { Host } from "@iotabox/core"
import type { EndpointHandler, EndpointInfo, InvokeOptions } from "@iotabox/types"
import { ContextError } from "@iotabox/types"

const NAME_PATTERN = /^\w[\w.:-]{0,63}$/
const DEFAULT_TIMEOUT = 30_000

interface EndpointEntry {
  instanceId: string
  pluginId: string
  order: number
  handlers: Map<string, EndpointHandler>
}

interface PendingCall {
  caller: string
  callee: string
  controller: AbortController
}

export interface EndpointRegistry {
  expose: (owner: EndpointOwner, name: string, handler: EndpointHandler) => () => void
  invoke: (
    owner: EndpointOwner,
    target: { instance?: string, plugin?: string },
    name: string,
    payload?: unknown,
    opts?: InvokeOptions,
  ) => Promise<unknown>
  list: (owner: EndpointOwner) => Promise<EndpointInfo[]>
}

function abortError(reason: unknown): ContextError {
  if (reason === "timeout")
    return new ContextError("ETIMEDOUT", "endpoint call timed out")
  if (reason === "callee-stopped")
    return new ContextError("EUNAVAILABLE", "target instance stopped")
  return new ContextError("EABORTED", "endpoint call aborted")
}

function remoteError(error: unknown): ContextError {
  if (error instanceof ContextError)
    return new ContextError("EREMOTE", error.message, { name: error.name, message: error.message, code: error.code })
  if (error instanceof Error)
    return new ContextError("EREMOTE", error.message, { name: error.name, message: error.message })
  return new ContextError("EREMOTE", String(error), {
    name: "Error",
    message: String(error),
  })
}

function orderOf(instanceId: string): number {
  const match = /#(\d+)$/.exec(instanceId)
  return match
    ? Number(match[1])
    : Number.MAX_SAFE_INTEGER
}

function createEndpointRegistry(host: Host): EndpointRegistry {
  const entries = new Map<string, EndpointEntry>()
  const pending = new Set<PendingCall>()

  const dropInstance = (instanceId: string): void => {
    entries.delete(instanceId)
    for (const call of [...pending]) {
      if (call.callee === instanceId)
        call.controller.abort("callee-stopped")
      else if (call.caller === instanceId)
        call.controller.abort("caller-stopped")
    }
  }

  host.subscribe((event) => {
    if (event.type === "stop") {
      dropInstance(event.info.instanceId)
      return
    }
    if (event.type === "update" && (event.info.state === "stopping" || event.info.state === "failed"))
      dropInstance(event.info.instanceId)
  })

  const liveOf = (pluginId: string) => host.listInstances({ pluginId })
    .filter(item => item.state === "starting" || item.state === "running")

  const pick = (pluginId: string, name: string): EndpointEntry | undefined =>
    [
      ...entries.values(),
    ]
      .filter(entry => entry.pluginId === pluginId && entry.handlers.has(name))
      .sort((a, b) => a.order - b.order)[0]

  const expose = (owner: EndpointOwner, name: string, handler: EndpointHandler): (() => void) => {
    if (!NAME_PATTERN.test(name))
      throw new ContextError("EINVAL", `invalid endpoint name: ${name}`)
    if (typeof handler !== "function")
      throw new ContextError("EINVAL", "endpoint handler must be a function")
    if (host.getInfo(owner.instanceId) === undefined)
      throw new ContextError("ENOENT", `instance ${owner.instanceId} is not running`)

    let entry = entries.get(owner.instanceId)
    if (entry === undefined) {
      entry = {
        instanceId: owner.instanceId,
        pluginId: owner.pluginId,
        order: orderOf(owner.instanceId),
        handlers: new Map(),
      }
      entries.set(owner.instanceId, entry)
    }
    if (entry.handlers.has(name))
      throw new ContextError("EINVAL", `endpoint ${name} is already exposed`)

    entry.handlers.set(name, handler)
    let disposed = false
    return () => {
      if (disposed)
        return
      disposed = true
      const current = entries.get(owner.instanceId)
      if (current?.handlers.get(name) === handler)
        current.handlers.delete(name)
      if (current !== undefined && current.handlers.size === 0)
        entries.delete(owner.instanceId)
    }
  }

  const resolveTarget = async (
    owner: EndpointOwner,
    target: { instance?: string, plugin?: string },
    name: string,
    start: boolean,
  ): Promise<EndpointEntry> => {
    const hasInstance = typeof target.instance === "string"
    const hasPlugin = typeof target.plugin === "string"
    if (hasInstance === hasPlugin)
      throw new ContextError("EINVAL", "endpoint target needs exactly one of instance or plugin")

    if (hasInstance) {
      const instanceId = target.instance as string
      const entry = entries.get(instanceId)
      if (entry === undefined)
        throw new ContextError("ENOENT", `instance ${instanceId} is not available`)
      if (!owner.canInvoke(entry.pluginId))
        throw new ContextError("EPERM", `endpoints:invoke:${entry.pluginId} is required`)
      if (!entry.handlers.has(name))
        throw new ContextError("ENOENT", `endpoint ${name} is not exposed by instance ${instanceId}`)
      return entry
    }

    const pluginId = target.plugin as string
    if (host.getPlugin(pluginId) === undefined)
      throw new ContextError("ENOENT", `plugin ${pluginId} is not registered`)
    if (!owner.canInvoke(pluginId))
      throw new ContextError("EPERM", `endpoints:invoke:${pluginId} is required`)

    let chosen = pick(pluginId, name)
    if (chosen !== undefined)
      return chosen

    if (liveOf(pluginId).length > 0)
      throw new ContextError("ENOENT", `endpoint ${name} is not exposed by plugin ${pluginId}`)

    if (!start)
      throw new ContextError("EUNAVAILABLE", `plugin ${pluginId} has no live instance`)

    await host.start(pluginId)
    chosen = pick(pluginId, name)
    if (chosen !== undefined)
      return chosen
    if (liveOf(pluginId).length > 0)
      throw new ContextError("ENOENT", `endpoint ${name} is not exposed by plugin ${pluginId}`)
    throw new ContextError("EUNAVAILABLE", `plugin ${pluginId} failed to start`)
  }

  const invoke = async (
    owner: EndpointOwner,
    target: { instance?: string, plugin?: string },
    name: string,
    payload?: unknown,
    opts?: InvokeOptions,
  ): Promise<unknown> => {
    if (!NAME_PATTERN.test(name))
      throw new ContextError("EINVAL", `invalid endpoint name: ${name}`)
    const timeout = opts?.timeout ?? DEFAULT_TIMEOUT
    if (!Number.isFinite(timeout) || timeout < 0)
      throw new ContextError("EINVAL", "endpoint timeout must be a non-negative number")

    let clonedPayload: unknown
    try {
      clonedPayload = structuredClone(payload)
    }
    catch {
      throw new ContextError("EINVAL", "endpoint payload is not cloneable")
    }

    const entry = await resolveTarget(owner, target, name, opts?.start === true)
    const handler = entry.handlers.get(name)
    if (handler === undefined)
      throw new ContextError("ENOENT", `endpoint ${name} is not exposed`)

    const caller = { instanceId: owner.instanceId, pluginId: owner.pluginId }
    const controller = new AbortController()
    const call: PendingCall = { caller: owner.instanceId, callee: entry.instanceId, controller }
    pending.add(call)

    const onCallerAbort = (): void => controller.abort("aborted")
    if (opts?.signal?.aborted)
      controller.abort("aborted")
    else
      opts?.signal?.addEventListener("abort", onCallerAbort, { once: true })

    let timer: ReturnType<typeof setTimeout> | undefined
    if (!controller.signal.aborted && timeout > 0)
      timer = setTimeout(() => controller.abort("timeout"), timeout)

    try {
      if (controller.signal.aborted)
        throw abortError(controller.signal.reason)

      const result = await new Promise<unknown>((resolve, reject) => {
        const onAbort = (): void => {
          reject(abortError(controller.signal.reason))
        }
        if (controller.signal.aborted) {
          onAbort()
          return
        }
        controller.signal.addEventListener("abort", onAbort, { once: true })
        Promise.resolve()
          .then(() => handler(clonedPayload, { signal: controller.signal, caller }))
          .then(resolve, error => reject(remoteError(error)))
          .finally(() => controller.signal.removeEventListener("abort", onAbort))
      })

      try {
        return structuredClone(result)
      }
      catch {
        throw new ContextError("EREMOTE", "endpoint result is not cloneable")
      }
    }
    finally {
      if (timer !== undefined)
        clearTimeout(timer)
      opts?.signal?.removeEventListener("abort", onCallerAbort)
      pending.delete(call)
    }
  }

  const list = (owner: EndpointOwner): EndpointInfo[] => [
    ...entries.values(),
  ].flatMap((entry) => {
    if (!owner.builtin && !owner.canInvoke(entry.pluginId))
      return []
    return [
      ...entry.handlers.keys(),
    ].map(name => ({
      pluginId: entry.pluginId,
      instanceId: entry.instanceId,
      name,
    }))
  })

  return {
    expose,
    invoke,
    list: owner => Promise.resolve(list(owner)),
  }
}

let current: EndpointRegistry | undefined

export function installEndpointRegistry(host: Host): void {
  current = createEndpointRegistry(host)
}

export function getEndpointRegistry(): EndpointRegistry {
  if (current === undefined)
    throw new ContextError("EUNAVAILABLE", "endpoint registry is not ready")
  return current
}
