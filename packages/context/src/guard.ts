import type { DeclaredCapability, StoreNamespace } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"
import { BUILTIN_ONLY_CAPABILITIES, ContextError } from "@iotabox/types"

export function notReady<T>(feature: string): Promise<T> {
  return Promise.reject(new ContextError("EUNAVAILABLE", `${feature} is not implemented yet`))
}

export function createGuard(options: ContextOptions): Guard {
  const { source, capabilities, bindings } = options

  const can = (capability: DeclaredCapability): boolean => {
    const builtinOnly = BUILTIN_ONLY_CAPABILITIES as readonly string[]
    if (builtinOnly.includes(capability) && source !== "builtin")
      return false
    if (capabilities.includes(capability))
      return true
    if (capability.startsWith("endpoints:invoke:"))
      return capabilities.includes("endpoints:invoke")
    return false
  }

  const require = (capability: DeclaredCapability, feature: string): Promise<void> => {
    if (can(capability))
      return Promise.resolve()
    return Promise.reject(new ContextError("EPERM", `${feature} requires ${capability}`))
  }

  const namespace = (scope: string, read: DeclaredCapability, write: DeclaredCapability, feature: string): StoreNamespace => ({
    get: <T = unknown>(key: string) => require(read, `${feature}.get`).then(() => bindings.store.get(scope, key) as T | undefined),
    set: (key, value) => require(write, `${feature}.set`).then(() => {
      bindings.store.set(scope, key, value)
    }),
    delete: key => require(write, `${feature}.delete`).then(() => {
      bindings.store.delete(scope, key)
    }),
    keys: () => require(read, `${feature}.keys`).then(() => bindings.store.keys(scope)),
    watch: (key, cb) => {
      if (!can(read))
        return () => undefined
      return bindings.store.watch(scope, key, cb)
    },
  })

  return { can, require, namespace }
}
