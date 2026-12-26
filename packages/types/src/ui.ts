import type { InstanceSurface } from "./instance"

export type NotificationLevel = "info" | "success" | "warn" | "error"

export interface NotifyOptions {
  level?: NotificationLevel
  title: string
  body?: string
  silent?: boolean
}

export interface AlertOptions {
  level?: Exclude<NotificationLevel, "success">
  title: string
  body?: string
  confirmText?: string
  cancelText?: string
  danger?: boolean
}

export interface NotifyHandle {
  id: string
  dismiss: () => void
}

export interface UiApi {
  readonly surface: InstanceSurface
  /** 小组件实例的 widget id, 标签页实例为 null */
  readonly widgetId: string | null
  setTitle: (title: string) => Promise<void>
  setBadge: (text: string | null) => Promise<void>
  focus: () => Promise<void>
  close: () => Promise<void>
  guard: (guard: () => boolean | Promise<boolean>) => Promise<() => void>
}
