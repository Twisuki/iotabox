import type { AlertOptions, NotifyHandle, NotifyOptions, ToastHandle, ToastOptions } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"

export function createNotifications(options: ContextOptions, guard: Guard): {
  toast: (opts: ToastOptions) => Promise<ToastHandle>
  notify: (opts: NotifyOptions) => Promise<NotifyHandle>
  alert: (opts: AlertOptions) => Promise<boolean>
} {
  const { notifications } = options.bindings

  return {
    toast: opts => guard.require("toast", "toast").then(() => notifications.toast(opts)),
    notify: opts => guard.require("notify", "notify").then(() => notifications.notify(opts)),
    alert: opts => guard.require("alert", "alert").then(() => notifications.alert(opts)),
  }
}
