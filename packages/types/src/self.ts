export interface PathsApi {
  readonly data: string
  readonly temp: string
  readonly cwd: string | null
}

export interface SelfApi {
  readonly id: string
  readonly pluginId: string
  readonly args: unknown
  readonly signal: AbortSignal
  /** 终止自身实例, 走 onStop */
  stop: () => Promise<void>
  abort: (reason?: string) => Promise<void>
}
