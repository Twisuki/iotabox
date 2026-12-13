import type { ThemeSource } from "./theme"

export type NotificationLevel = "info" | "success" | "warn" | "error"

export interface ToastOptions {
  level?: NotificationLevel
  title: string
  body?: string
  timeout?: number
}

export interface NotifyOptions extends ToastOptions {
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

export interface ToastHandle {
  dismiss: () => void
}

export interface NotifyHandle extends ToastHandle {
  id: string
}

export interface UiApi {
  setThemeSource: (source: ThemeSource) => Promise<void>
  resize: (opts: { width: number, height: number }) => Promise<void>
}
