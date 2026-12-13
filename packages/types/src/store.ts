export interface StoreNamespace {
  get: <T = unknown>(key: string) => Promise<T | undefined>
  set: (key: string, value: unknown) => Promise<void>
  delete: (key: string) => Promise<void>
  keys: () => Promise<string[]>
  watch: (key: string, cb: (value: unknown) => void) => () => void
}

export interface StoreApi {
  readonly instance: StoreNamespace
  readonly plugin: StoreNamespace
  readonly global: StoreNamespace
}
