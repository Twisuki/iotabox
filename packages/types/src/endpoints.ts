export interface EndpointInfo {
  pluginId: string
  instanceId: string
  name: string
}

export interface InvokeOptions {
  timeout?: number
  signal?: AbortSignal
  start?: boolean
}

export interface EndpointApi {
  expose: (name: string, handler: (payload?: unknown) => unknown | Promise<unknown>) => () => void
  invoke: (
    target: { instance?: string, plugin?: string },
    name: string,
    payload?: unknown,
    opts?: InvokeOptions,
  ) => Promise<unknown>
  list: () => Promise<EndpointInfo[]>
}
