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

export interface EndpointCallContext {
  /** 调用方取消, 超时, 任一方实例停止时触发 */
  signal: AbortSignal
  caller: { instanceId: string, pluginId: string }
}

export type EndpointHandler = (payload: unknown, context: EndpointCallContext) => unknown | Promise<unknown>

export interface EndpointApi {
  expose: (name: string, handler: EndpointHandler) => () => void
  invoke: (
    target: { instance?: string, plugin?: string },
    name: string,
    payload?: unknown,
    opts?: InvokeOptions,
  ) => Promise<unknown>
  list: () => Promise<EndpointInfo[]>
}
