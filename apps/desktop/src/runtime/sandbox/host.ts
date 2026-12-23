import type { AlertOptions, Context, EndpointHandler, NotifyOptions, TaskOptions, ToastOptions } from "@iotabox/types"
import { ContextError } from "@iotabox/types"

type Handler = (args: unknown[]) => unknown

interface HandleRecord {
  kind: string
  target: object
  allowed: string[]
}

export interface HostBridge {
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
  let nextHandle = 1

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

  handlers.set("toast", args => context.toast(args[0] as ToastOptions)
    .then(handle => ({
      handleId: registerHandle("toast", handle as unknown as object, ["dismiss"]),
    })))

  handlers.set("notify", args => context.notify(args[0] as NotifyOptions)
    .then(handle => ({
      id: handle.id,
      handleId: registerHandle("notify", handle as unknown as object, ["dismiss"]),
    })))

  handlers.set("alert", args => context.alert(args[0] as AlertOptions))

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
    handlers.clear()
  }

  return {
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
