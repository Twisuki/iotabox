import { log } from "@/logger"
import { notifications } from "./notifications"

let watched = false

/** 监听未捕获异常与错误, 把 rejection 变成一条通知 */
export function watchGlobalErrors(): void {
  if (watched)
    return

  watched = true

  window.addEventListener("unhandledrejection", (event) => {
    const reason: unknown = event.reason
    log.error("unhandled rejection", reason)
    void notifications.notify({
      level: "error",
      title: "未捕获异常",
      body: reason instanceof Error
        ? reason.message
        : String(reason),
    })
  })

  window.addEventListener("error", (event) => {
    log.error("uncaught error", event.error ?? event.message)
  })
}
