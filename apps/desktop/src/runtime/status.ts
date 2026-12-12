import type { InstanceState, NotificationLevel } from "@iotabox/types"
import type { ColorName } from "@iotabox/ui"

/** 通知与 toast 的等级到色相 */
export const levelColor: Record<NotificationLevel, ColorName> = {
  info: "primary",
  success: "green",
  warn: "orange",
  error: "red",
}

/** 实例状态到色相 */
export const instanceColor: Record<InstanceState, ColorName> = {
  starting: "primary",
  running: "green",
  stopping: "orange",
  failed: "red",
}
