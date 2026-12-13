export interface TabApi {
  setTitle: (title: string) => Promise<void>
  setBadge: (text: string | null) => Promise<void>
  focus: () => Promise<void>
  close: () => Promise<void>
  guard: (guard: () => boolean | Promise<boolean>) => Promise<() => void>
}
