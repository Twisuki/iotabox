import type { AgentApi } from "./agent"
import type { DeclaredCapability } from "./capability"
import type { EndpointApi } from "./endpoints"
import type { FsApi } from "./fs"
import type { HostApi } from "./host"
import type { InstancesApi } from "./instances"
import type { LogApi } from "./log"
import type { NetApi } from "./net"
import type { ProcessApi } from "./process"
import type { RegistryApi } from "./registry"
import type { PathsApi, SelfApi } from "./self"
import type { StoreApi } from "./store"
import type { TaskApi } from "./task"
import type { AlertOptions, NotifyHandle, NotifyOptions, ToastHandle, ToastOptions, UiApi } from "./ui"

export interface Context {
  readonly self: SelfApi
  readonly log: LogApi
  readonly paths: PathsApi
  readonly fs: FsApi
  readonly process: ProcessApi
  readonly instances: InstancesApi
  readonly endpoints: EndpointApi
  readonly registry: RegistryApi
  readonly net: NetApi
  readonly host: HostApi
  readonly task: TaskApi
  readonly toast: (opts: ToastOptions) => Promise<ToastHandle>
  readonly notify: (opts: NotifyOptions) => Promise<NotifyHandle>
  readonly alert: (opts: AlertOptions) => Promise<boolean>
  readonly ui: UiApi
  readonly store: StoreApi
  readonly agent: AgentApi
  can: (capability: DeclaredCapability) => boolean
}
