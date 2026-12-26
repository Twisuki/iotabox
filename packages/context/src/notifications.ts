import type { AlertOptions, NotifyHandle, NotifyOptions } from "@iotabox/types"
import type { ContextOptions, Guard } from "./types"

export function createNotifications(options: ContextOptions, guard: Guard): {
  toast: (text: string) => Promise<void>
  notify: (opts: NotifyOptions) => Promise<NotifyHandle>
  alert: (opts: AlertOptions) => Promise<boolean>
} {
  const { notifications } = options.bindings

  return {
    toast: text => guard.require("toast", "toast").then(() => {
      notifications.toast(text)
    }),
    notify: opts => guard.require("notify", "notify").then(() => notifications.notify(opts)),
    alert: opts => guard.require("alert", "alert").then(() => notifications.alert(opts)),
  }
}
